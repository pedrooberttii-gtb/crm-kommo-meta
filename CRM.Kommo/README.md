# 🔗 Integração Kommo CRM ↔ Meta Conversions API

API profissional em Node.js para integrar automaticamente leads do Kommo CRM com a Meta Conversions API (Facebook Pixel).

## 📋 Sobre o Projeto

Quando um lead é movido para a etapa **FECHADO-GANHO** no Kommo, esta API:
1. ✅ Recebe o webhook do Kommo
2. 🔍 Busca os dados completos do lead e contato
3. 🔐 Normaliza e aplica hash SHA256 nos dados sensíveis
4. 📤 Envia evento `Purchase` para a Meta Conversions API

## 🚀 Tecnologias

- Node.js
- Express
- Axios
- Crypto (SHA256)
- dotenv

## 📦 Instalação

### 1. Clone ou crie o projeto

```bash
# Se já tiver os arquivos, entre na pasta
cd kommo-meta-integration

# Instale as dependências
npm install
```

### 2. Configure as variáveis de ambiente

Copie o arquivo `.env.example` para `.env`:

```bash
cp .env.example .env
```

Edite o arquivo `.env` com suas credenciais:

```env
# Configuração do Servidor
PORT=3000

# Configuração do Kommo CRM
KOMMO_SUBDOMAIN=nathanbertti11
KOMMO_LONG_LIVED_TOKEN=seu_token_de_longa_duracao_aqui

# Configuração da Meta Conversions API
META_PIXEL_ID=996493672877722
META_ACCESS_TOKEN=seu_access_token_da_meta_aqui

# Configuração do Evento
EVENT_NAME=Purchase
EVENT_VALUE=37
EVENT_CURRENCY=BRL

# Modo de Teste (opcional)
# META_TEST_EVENT_CODE=TEST12345
```

## 🔑 Como obter as credenciais

### Token de Longa Duração do Kommo

1. Acesse o Kommo: `https://nathanbertti11.kommo.com`
2. Vá em **Configurações** → **Integrações**
3. Crie uma integração personalizada
4. Gere um token de longa duração (long-lived token)
5. Copie o token e cole em `KOMMO_LONG_LIVED_TOKEN`

### Access Token da Meta

1. Acesse: https://business.facebook.com/events_manager2
2. Selecione seu Pixel (ID: 996493672877722)
3. Vá em **Configurações** → **Conversions API**
4. Clique em **Gerar Token de Acesso**
5. Copie o token e cole em `META_ACCESS_TOKEN`

### Test Event Code (Opcional)

Para testar eventos sem enviá-los para produção:

1. Na página da Conversions API, vá em **Testar Eventos**
2. Copie o código de teste exibido
3. Cole em `META_TEST_EVENT_CODE` no seu `.env`
4. **Importante:** Remova ou comente esta linha quando for para produção!

## 🏃 Executando Localmente

### Modo Desenvolvimento (com auto-reload)

```bash
npm run dev
```

### Modo Produção

```bash
npm start
```

O servidor iniciará na porta configurada (padrão: 3000).

Você verá:

```
╔════════════════════════════════════════════════╗
║   Kommo → Meta Conversions API Integration     ║
╚════════════════════════════════════════════════╝

🚀 Servidor rodando na porta 3000
📍 Webhook URL: http://localhost:3000/webhook/kommo
💚 Health Check: http://localhost:3000/health

Pronto para receber webhooks! 🎉
```

## 🧪 Testando Localmente

### 1. Teste o Health Check

```bash
curl http://localhost:3000/health
```

Resposta esperada:
```json
{
  "status": "OK",
  "service": "Kommo-Meta Integration",
  "timestamp": "2024-01-20T10:30:00.000Z"
}
```

### 2. Teste o webhook com dados simulados

```bash
curl -X POST http://localhost:3000/webhook/kommo \
  -H "Content-Type: application/json" \
  -d '{
    "leads": {
      "status": [
        {
          "id": 12345678,
          "status_id": 142,
          "pipeline_id": 1
        }
      ]
    }
  }'
```

**Nota:** Substitua `12345678` pelo ID de um lead real do seu Kommo.

### 3. Usando ngrok para teste com Kommo real (antes do deploy)

Se quiser testar com o Kommo antes de fazer deploy:

```bash
# Instale o ngrok: https://ngrok.com/download
ngrok http 3000
```

O ngrok gerará uma URL pública (ex: `https://abc123.ngrok.io`).
Use essa URL temporária no webhook do Kommo: `https://abc123.ngrok.io/webhook/kommo`

## 🌐 Deploy em Produção

### Opção 1: Deploy no Render (Recomendado - Gratuito)

1. Acesse: https://render.com
2. Crie uma conta (pode usar GitHub)
3. Clique em **New +** → **Web Service**
4. Conecte seu repositório GitHub ou faça upload dos arquivos
5. Configure:
   - **Name:** kommo-meta-integration
   - **Environment:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
6. Adicione as variáveis de ambiente:
   - Clique em **Environment**
   - Adicione todas as variáveis do seu `.env`
7. Clique em **Create Web Service**

Após o deploy, você receberá uma URL como:
```
https://kommo-meta-integration.onrender.com
```

### Opção 2: Deploy no Railway

1. Acesse: https://railway.app
2. Crie uma conta
3. Clique em **New Project** → **Deploy from GitHub**
4. Selecione seu repositório
5. Adicione as variáveis de ambiente
6. Deploy automático!

URL gerada:
```
https://kommo-meta-integration-production.up.railway.app
```

### Opção 3: VPS (DigitalOcean, AWS, etc)

```bash
# No servidor
git clone seu-repositorio
cd kommo-meta-integration
npm install
cp .env.example .env
nano .env  # Configure suas variáveis

# Instale PM2 para manter o processo rodando
npm install -g pm2
pm2 start server.js --name kommo-meta
pm2 startup
pm2 save

# Configure nginx como proxy reverso (opcional)
```

## ⚙️ Configurando o Webhook no Kommo

1. Acesse o Kommo: `https://nathanbertti11.kommo.com`
2. Vá em **Configurações** → **Webhooks**
3. Clique em **Adicionar Webhook**
4. Configure:
   - **URL:** Cole a URL do seu deploy + `/webhook/kommo`
     - Exemplo Render: `https://kommo-meta-integration.onrender.com/webhook/kommo`
     - Exemplo Railway: `https://kommo-meta-integration-production.up.railway.app/webhook/kommo`
   - **Eventos:** Selecione **Negócio atualizado (Lead)** ou **Status alterado**
   - **Etapa:** FECHADO-GANHO
5. Salve o webhook

## 🔍 Verificando se está funcionando

### 1. Monitore os logs

**No Render:**
- Vá em **Logs** no painel do seu serviço
- Você verá os logs em tempo real

**No Railway:**
- Clique no seu serviço e vá em **Deployments** → **View Logs**

**Localmente:**
- Os logs aparecem direto no terminal

### 2. Teste com um lead real

1. No Kommo, mova um lead existente para a etapa **FECHADO-GANHO**
2. Observe os logs da sua API
3. Verifique no Meta Events Manager se o evento chegou:
   - https://business.facebook.com/events_manager2
   - Vá em **Testar Eventos** (se estiver usando test_event_code)
   - Ou vá em **Visão Geral** para ver eventos de produção

### 3. O que você verá nos logs

```
=== WEBHOOK RECEBIDO ===
[WEBHOOK] lead_id encontrado: 12345678
[KOMMO] Buscando lead 12345678...
[KOMMO] Lead encontrado: Nome do Lead
[KOMMO] Buscando contato 87654321...
[KOMMO] Contato encontrado: João Silva
[DADOS] Nome encontrado: ✓
[DADOS] Email encontrado: ✓
[DADOS] Telefone encontrado: ✓
[NORMALIZAÇÃO] Email: normalizado
[NORMALIZAÇÃO] Telefone: normalizado
[HASH] Dados hashados com sucesso
[META] Enviando evento para Conversions API...
[META] Event ID: kommo_12345678_1234567890
[SUCESSO] Evento enviado com sucesso!
```

## 🔐 Segurança

✅ **Boas práticas implementadas:**
- Tokens nunca são expostos nos logs
- Dados sensíveis (email, telefone, nome) são hasheados com SHA256
- Variáveis de ambiente para todas as credenciais
- Validação de dados antes de enviar para a Meta
- Tratamento de erros robusto

## 🐛 Troubleshooting

### Erro: "lead_id não encontrado no payload"

**Solução:** O Kommo pode enviar o webhook em formatos diferentes. Os logs mostrarão o payload completo recebido. Verifique a estrutura e ajuste o código se necessário.

### Erro: "Contato não possui email nem telefone"

**Solução:** Certifique-se de que o contato no Kommo tem pelo menos email ou telefone preenchido.

### Erro 401 no Kommo

**Solução:** Seu token expirou ou está incorreto. Gere um novo token de longa duração.

### Erro 400 na Meta

**Solução:** Verifique se o `META_ACCESS_TOKEN` e `META_PIXEL_ID` estão corretos.

### Eventos não aparecem na Meta

**Soluções:**
1. Se estiver usando `META_TEST_EVENT_CODE`, vá em **Testar Eventos**
2. Aguarde alguns minutos (pode haver atraso)
3. Verifique se o Pixel está ativo
4. Confira os logs para ver se há erros

## 📊 Estrutura dos Dados Enviados

### Para a Meta Conversions API:

```json
{
  "event_name": "Purchase",
  "event_time": 1234567890,
  "action_source": "system_generated",
  "event_id": "kommo_12345678_1234567890",
  "user_data": {
    "em": ["hash_do_email"],
    "ph": ["hash_do_telefone"],
    "fn": ["hash_do_primeiro_nome"],
    "ln": ["hash_do_sobrenome"],
    "external_id": ["hash_do_lead_id"]
  },
  "custom_data": {
    "currency": "BRL",
    "value": 37,
    "lead_id": 12345678,
    "source": "Kommo",
    "stage": "FECHADO-GANHO"
  }
}
```

## 📝 Endpoints Disponíveis

### GET /health
Verifica se a API está funcionando.

**Resposta:**
```json
{
  "status": "OK",
  "service": "Kommo-Meta Integration",
  "timestamp": "2024-01-20T10:30:00.000Z"
}
```

### POST /webhook/kommo
Recebe webhooks do Kommo e processa os eventos.

**Payload esperado:** Conforme documentação do Kommo.

## 🤝 Suporte

Se tiver problemas:
1. Verifique os logs da aplicação
2. Confira se todas as variáveis de ambiente estão corretas
3. Teste primeiro em modo de teste (`META_TEST_EVENT_CODE`)
4. Verifique a documentação do Kommo e Meta

## 📄 Licença

ISC

---

**Desenvolvido com ❤️ para integração Kommo + Meta**
