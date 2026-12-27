# JARVIS

Assistente pessoal (app web para telemóvel). Cola a chave do Groq (`gsk_`) e/ou da NVIDIA (`nvapi-`).

## Se a NVIDIA não responder
A NVIDIA costuma bloquear pedidos vindos do navegador. Solução grátis:
1. Em dash.cloudflare.com, cria um Worker e cola o conteúdo de `worker.js`.
2. Confirma que `ORIGINS` inclui o endereço onde abres o Jarvis (sem barra nem caminho).
3. No Jarvis, em Definições, põe em "Endereço da NVIDIA": `https://O-TEU-WORKER.workers.dev/v1`

## Android e Windows
Cada envio para `main` constrói o APK e o instalador (separador **Releases**).
Na app Windows, o Jarvis pode executar comandos, ler e gravar ficheiros e ver o ecrã, sempre com a tua autorização. Lê o que ele pede antes de permitires.
Gmail e agenda: ver `gmail/LEIAME.md`.
