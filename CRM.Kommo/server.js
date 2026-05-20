require('dotenv').config();
const express = require('express');
const axios = require('axios');
const crypto = require('crypto');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Configurações da aplicação
const PORT = process.env.PORT || 3000;
const KOMMO_SUBDOMAIN = process.env.KOMMO_SUBDOMAIN;
const KOMMO_LONG_LIVED_TOKEN = process.env.KOMMO_LONG_LIVED_TOKEN;
const META_PIXEL_ID = process.env.META_PIXEL_ID;
const META_ACCESS_TOKEN = process.env.META_ACCESS_TOKEN;
const EVENT_NAME = process.env.EVENT_NAME || 'Purchase';
const EVENT_VALUE = parseFloat(process.env.EVENT_VALUE) || 37;
const EVENT_CURRENCY = process.env.EVENT_CURRENCY || 'BRL';
const META_TEST_EVENT_CODE = process.env.META_TEST_EVENT_CODE || null;

// Função para criar hash SHA256
function hashSHA256(value) {
  if (!value) return null;
  return crypto.createHash('sha256').update(value.toString()).digest('hex');
}

// Função para normalizar telefone brasileiro
function normalizePhone(phone) {
  if (!phone) return null;
  
  // Remove tudo que não for número
  let cleaned = phone.replace(/\D/g, '');
  
  // Se for telefone brasileiro sem código do país (tem 10 ou 11 dígitos), adiciona 55
  if (cleaned.length === 10 || cleaned.length === 11) {
    cleaned = '55' + cleaned;
  }
  
  return cleaned;
}

// Função para normalizar email
function normalizeEmail(email) {
  if (!email) return null;
  return email.trim().toLowerCase();
}

// Função para normalizar nome
function normalizeName(name) {
  if (!name) return null;
  return name.trim().toLowerCase();
}

// Função para separar primeiro nome e sobrenome
function splitName(fullName) {
  if (!fullName) return { firstName: null, lastName: null };
  
  const normalized = normalizeName(fullName);
  const parts = normalized.split(' ').filter(p => p.length > 0);
  
  if (parts.length === 0) {
    return { firstName: null, lastName: null };
  } else if (parts.length === 1) {
    return { firstName: parts[0], lastName: null };
  } else {
    return {
      firstName: parts[0],
      lastName: parts.slice(1).join(' ')
    };
  }
}

// Função para extrair lead_id do payload do webhook
function extractLeadId(body) {
  // Tenta diferentes caminhos comuns onde o lead_id pode estar
  const paths = [
    () => body.lead_id,
    () => body.leads?.status?.[0]?.id,
    () => body.leads?.add?.[0]?.id,
    () => body.leads?.update?.[0]?.id,
    () => body.leads?.[0]?.id,
    () => body.id
  ];
  
  for (const pathFn of paths) {
    try {
      const id = pathFn();
      if (id) return id;
    } catch (e) {
      continue;
    }
  }
  
  return null;
}

// Função para buscar lead na Kommo
async function getLeadFromKommo(leadId) {
  const url = `https://${KOMMO_SUBDOMAIN}.kommo.com/api/v4/leads/${leadId}?with=contacts`;
  
  console.log(`[KOMMO] Buscando lead ${leadId}...`);
  
  const response = await axios.get(url, {
    headers: {
      'Authorization': `Bearer ${KOMMO_LONG_LIVED_TOKEN}`,
      'Content-Type': 'application/json'
    }
  });
  
  return response.data;
}

// Função para buscar contato na Kommo
async function getContactFromKommo(contactId) {
  const url = `https://${KOMMO_SUBDOMAIN}.kommo.com/api/v4/contacts/${contactId}`;
  
  console.log(`[KOMMO] Buscando contato ${contactId}...`);
  
  const response = await axios.get(url, {
    headers: {
      'Authorization': `Bearer ${KOMMO_LONG_LIVED_TOKEN}`,
      'Content-Type': 'application/json'
    }
  });
  
  return response.data;
}

// Função para extrair dados de contato
function extractContactData(contact) {
  let email = null;
  let phone = null;
  let name = contact.name || null;
  
  // Busca email nos custom_fields_values
  if (contact.custom_fields_values) {
    for (const field of contact.custom_fields_values) {
      if (field.field_code === 'EMAIL' && field.values && field.values.length > 0) {
        email = field.values[0].value;
      }
      if (field.field_code === 'PHONE' && field.values && field.values.length > 0) {
        phone = field.values[0].value;
      }
    }
  }
  
  return { name, email, phone };
}

// Função para enviar evento para Meta Conversions API
async function sendEventToMeta(leadId, userData, customData) {
  const url = `https://graph.facebook.com/v19.0/${META_PIXEL_ID}/events`;
  const timestamp = Math.floor(Date.now() / 1000);
  
  const payload = {
    data: [
      {
        event_name: EVENT_NAME,
        event_time: timestamp,
        action_source: 'system_generated',
        event_id: `kommo_${leadId}_${timestamp}`,
        user_data: userData,
        custom_data: customData
      }
    ],
    access_token: META_ACCESS_TOKEN
  };
  
  // Adiciona test_event_code se configurado
  if (META_TEST_EVENT_CODE) {
    payload.test_event_code = META_TEST_EVENT_CODE;
  }
  
  console.log('[META] Enviando evento para Conversions API...');
  console.log('[META] Event ID:', payload.data[0].event_id);
  
  const response = await axios.post(url, payload, {
    headers: {
      'Content-Type': 'application/json'
    }
  });
  
  return response.data;
}

// Endpoint de health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    service: 'Kommo-Meta Integration',
    timestamp: new Date().toISOString()
  });
});

// Endpoint para receber webhooks do Kommo
app.post('/webhook/kommo', async (req, res) => {
  console.log('\n=== WEBHOOK RECEBIDO ===');
  console.log('Timestamp:', new Date().toISOString());
  
  try {
    // Log do payload completo (útil para debug)
    console.log('[WEBHOOK] Payload recebido:', JSON.stringify(req.body, null, 2));
    
    // Extrai lead_id do payload
    const leadId = extractLeadId(req.body);
    
    if (!leadId) {
      console.error('[ERRO] lead_id não encontrado no payload');
      return res.status(400).json({ 
        error: 'lead_id não encontrado no payload do webhook',
        received: req.body 
      });
    }
    
    console.log('[WEBHOOK] lead_id encontrado:', leadId);
    
    // Busca dados do lead na Kommo
    const leadData = await getLeadFromKommo(leadId);
    console.log('[KOMMO] Lead encontrado:', leadData.name || 'sem nome');
    
    // Verifica se há contatos relacionados
    if (!leadData._embedded?.contacts || leadData._embedded.contacts.length === 0) {
      console.error('[ERRO] Nenhum contato encontrado para o lead');
      return res.status(400).json({ 
        error: 'Nenhum contato encontrado para o lead',
        lead_id: leadId 
      });
    }
    
    // Pega o primeiro contato
    const firstContactId = leadData._embedded.contacts[0].id;
    console.log('[KOMMO] Primeiro contato ID:', firstContactId);
    
    // Busca dados completos do contato
    const contactData = await getContactFromKommo(firstContactId);
    console.log('[KOMMO] Contato encontrado:', contactData.name || 'sem nome');
    
    // Extrai email, telefone e nome
    const { name, email, phone } = extractContactData(contactData);
    
    console.log('[DADOS] Nome encontrado:', name ? '✓' : '✗');
    console.log('[DADOS] Email encontrado:', email ? '✓' : '✗');
    console.log('[DADOS] Telefone encontrado:', phone ? '✓' : '✗');
    
    // Valida se tem ao menos email ou telefone
    if (!email && !phone) {
      console.error('[ERRO] Contato não possui email nem telefone');
      return res.status(400).json({ 
        error: 'Contato não possui email nem telefone para enviar à Meta',
        lead_id: leadId,
        contact_id: firstContactId
      });
    }
    
    // Normaliza dados
    const normalizedEmail = normalizeEmail(email);
    const normalizedPhone = normalizePhone(phone);
    const { firstName, lastName } = splitName(name);
    
    console.log('[NORMALIZAÇÃO] Email:', normalizedEmail ? 'normalizado' : 'não disponível');
    console.log('[NORMALIZAÇÃO] Telefone:', normalizedPhone ? 'normalizado' : 'não disponível');
    console.log('[NORMALIZAÇÃO] Primeiro nome:', firstName || 'não disponível');
    console.log('[NORMALIZAÇÃO] Sobrenome:', lastName || 'não disponível');
    
    // Aplica hash SHA256
    const userData = {};
    
    if (normalizedEmail) {
      userData.em = [hashSHA256(normalizedEmail)];
    }
    
    if (normalizedPhone) {
      userData.ph = [hashSHA256(normalizedPhone)];
    }
    
    if (firstName) {
      userData.fn = [hashSHA256(firstName)];
    }
    
    if (lastName) {
      userData.ln = [hashSHA256(lastName)];
    }
    
    // Sempre incluir external_id
    userData.external_id = [hashSHA256(leadId.toString())];
    
    console.log('[HASH] Dados hashados com sucesso');
    
    // Prepara custom_data
    const customData = {
      currency: EVENT_CURRENCY,
      value: EVENT_VALUE,
      lead_id: leadId,
      source: 'Kommo',
      stage: 'FECHADO-GANHO'
    };
    
    // Envia para Meta Conversions API
    const metaResponse = await sendEventToMeta(leadId, userData, customData);
    
    console.log('[META] Resposta da Meta:', JSON.stringify(metaResponse, null, 2));
    console.log('[SUCESSO] Evento enviado com sucesso!');
    console.log('=== FIM DO PROCESSAMENTO ===\n');
    
    // Retorna sucesso
    res.json({
      success: true,
      message: 'Evento enviado para Meta Conversions API',
      lead_id: leadId,
      event_id: `kommo_${leadId}_${Math.floor(Date.now() / 1000)}`,
      meta_response: metaResponse
    });
    
  } catch (error) {
    console.error('[ERRO] Erro ao processar webhook:', error.message);
    
    if (error.response) {
      console.error('[ERRO] Status:', error.response.status);
      console.error('[ERRO] Dados:', JSON.stringify(error.response.data, null, 2));
    }
    
    console.log('=== FIM COM ERRO ===\n');
    
    res.status(500).json({
      success: false,
      error: error.message,
      details: error.response?.data || null
    });
  }
});

// Inicia o servidor
app.listen(PORT, () => {
  console.log('╔════════════════════════════════════════════════╗');
  console.log('║   Kommo → Meta Conversions API Integration     ║');
  console.log('╚════════════════════════════════════════════════╝');
  console.log('');
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
  console.log(`📍 Webhook URL: http://localhost:${PORT}/webhook/kommo`);
  console.log(`💚 Health Check: http://localhost:${PORT}/health`);
  console.log('');
  console.log('Configuração:');
  console.log(`  - Kommo Subdomain: ${KOMMO_SUBDOMAIN || '❌ NÃO CONFIGURADO'}`);
  console.log(`  - Meta Pixel ID: ${META_PIXEL_ID || '❌ NÃO CONFIGURADO'}`);
  console.log(`  - Event Name: ${EVENT_NAME}`);
  console.log(`  - Event Value: ${EVENT_CURRENCY} ${EVENT_VALUE}`);
  console.log(`  - Test Mode: ${META_TEST_EVENT_CODE ? '✓ Ativo' : '✗ Desativado'}`);
  console.log('');
  console.log('Pronto para receber webhooks! 🎉');
  console.log('');
});
