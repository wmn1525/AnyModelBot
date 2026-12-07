> **0.1.54** · Conecte o WhatsApp, importe habilidades locais, leia PDFs e documentos do Office, veja fórmulas e diagramas nas respostas e continue sessões do Claude Code ou Codex. O app inclui chinês tradicional (Taiwan). A recarga do Okinto continua no console web. As estatísticas ficam desligadas por padrão e só são enviadas após ativação e configuração de `AMB_TELEMETRY_URL`. [Português (Brasil)](./CHANGELOG_pt.md#0154---2026-12-07)

<h1 align="center">okbot</h1>

<p align="center"><b>Uma equipe de bots de IA no seu próprio computador. Qualquer modelo, pagamento por uso.</b></p>

<p align="center">
  <a href="https://bot.okinto.com/pt/">Site</a> |
  <a href="https://github.com/wmn1525/AnyModelBot/releases">Baixar</a> |
  <a href="./README.md">简体中文</a> |
[简体中文](./README.md) | [繁體中文（台灣）](./README_zh-TW.md) | [English](./README_en.md) | [日本語](./README_ja.md) | [한국어](./README_ko.md) | [Русский](./README_ru.md) | [Español](./README_es.md) | **Português (Brasil)** | [Türkçe](./README_tr.md)
  <a href="./README_en.md">English</a> |
  <a href="./README_ja.md">日本語</a> |
  <a href="./README_ko.md">한국어</a> |
  <a href="./README_ru.md">Русский</a> |
  <a href="./README_es.md">Español</a> |
  Português (Brasil) |
  <a href="https://api.okinto.com">Okinto</a> |
  <a href="https://api.okinto.com">Preços</a> |
  <a href="./docs/development_pt.md">Desenvolvimento</a> |
  <a href="https://github.com/wmn1525/AnyModelBot/issues">Feedback</a>
</p>

<div align="center">

[![Versão][release-shield]][releases-link]
[![Downloads][downloads-shield]][releases-link]
[![Estrelas][stars-shield]][stars-link]
[![Licença][license-shield]][license-link]
[![CI][ci-shield]][ci-link]

[![Plataformas][platform-shield]][releases-link]
[![Preços][pricing-shield]][pricing-link]
[![Okinto][okinto-shield]][okinto-link]

[![Discord][discord-shield]][discord-link]
[![Telegram][telegram-shield]][telegram-link]

</div>



# 🤖 okbot

O okbot é uma equipe de bots de IA para Windows, macOS e Linux que roda no seu computador. Cada bot tem sua própria persona, modelo padrão, espaço de trabalho e memória. Você pode conversar no app ou conectar WeChat, Feishu, Telegram, Slack ou Discord. Ele pode ler e gravar arquivos, executar comandos e operar a área de trabalho depois que você der permissão; antes de gravar fora do espaço de trabalho, ele pergunta.

Conversas, memória, arquivos e chaves de API ficam no seu dispositivo. Os modelos podem vir do [Okinto](https://api.okinto.com) (entre e pague pelo uso) ou das suas próprias chaves de API oficiais, enviadas diretamente ao provedor. O okbot em si não cobra assinatura.

Pronto para usar logo após a instalação: tarefas em segundo plano, regras agendadas e os itens que aguardam o seu OK já vêm integrados.

📥 [Baixar](#-baixar-e-executar) · 🌠 [Capturas de tela](#-capturas-de-tela) · 🌟 [Recursos](#-principais-recursos) · 🆚 [Comparação](#-okbot-vs-grok-bot-openai-dots-e-claude-duet) · 🔐 [Privacidade](#-como-funciona-e-privacidade)

⭐ Gostou do okbot? Dê uma estrela no repositório para acompanhar as novas versões.

---

O serviço de modelos é fornecido pela **[okinto](https://api.okinto.com)**. No aplicativo para desktop, entre na janela isolada da Okinto para carregar o saldo, os grupos e os modelos da conta. Você também pode usar uma chave de API do site. Docker e o código-fonte usam uma chave de API. Consulte preços e regras de uso [no console](https://api.okinto.com/pricing).

O modo Playground usa o saldo da conta; não oferece cotas separadas por bot, notificações, convites nem geração de vídeo. A geração de imagens depende dos modelos e das permissões disponíveis. Suas chaves oficiais continuam compatíveis.

API: `https://api.okinto.com`. [Documentação do New API](https://docs.newapi.pro).

---

# 📥 Baixar e executar

Escolha sua plataforma. A página de cada versão lista todos os instaladores e um arquivo `SHA256SUMS`.

| Plataforma | Arquitetura | Instalador | |
| :--- | :--- | :--- | :--- |
| ![Windows][win-badge] | x64 | `okbot-<version>-win-x64.exe` | [Baixar][releases-link] |
| ![Windows][win-badge] | arm64 | `okbot-<version>-win-arm64.exe` | [Baixar][releases-link] |
| ![macOS][mac-badge] | Apple silicon | `okbot-<version>-mac-arm64.dmg` | [Baixar][releases-link] |
| ![macOS][mac-badge] | Intel | `okbot-<version>-mac-x64.dmg` | [Baixar][releases-link] |
| ![Linux][linux-badge] | x64 | `okbot-<version>-linux-x86_64.AppImage` | [Baixar][releases-link] |
| ![Linux][linux-badge] | arm64 | `okbot-<version>-linux-arm64.AppImage` | [Baixar][releases-link] |



**Primeira execução.** Se o Windows mostrar um aviso de segurança, escolha *Mais informações → Executar assim mesmo*. O app para macOS é assinado com Developer ID e notarizado pela Apple: arraste-o para Aplicativos, abra-o e escolha Abrir se aparecer a confirmação de download da internet. No Linux, marque o AppImage como executável (`chmod +x`) e execute-o. Fechar a janela esconde o okbot na bandeja do sistema; para sair, use o menu da bandeja ou as Configurações.

**Verifique o download.**

```bash
sha256sum -c SHA256SUMS --ignore-missing
```

No macOS, use `shasum -a 256 <file>`; no Windows PowerShell, use `Get-FileHash <file>`. Compare o resultado com a linha em `SHA256SUMS`.

**Execute no Docker em um NAS ou servidor** (a imagem cobre x64 e arm64)

```bash
docker run -d --name amb -p 3600:3600 -v amb-data:/data ghcr.io/wmn1525/okbot
docker exec amb cat /data/ui-token   # depois abra http://<host>:3600/?token=<token>
```

Não exponha a porta 3600 diretamente à internet.

**Execute a partir do código-fonte**

```bash
git clone https://github.com/wmn1525/AnyModelBot.git
cd okbot
npm install
npm run setup      # baixa e compila o gateway incluído
npm start          # abre o console local em http://127.0.0.1:3600/ (na primeira vez, use o link com token que ele mostra)
```

Requisitos para compilar a partir do código-fonte: Node.js 22.13+ e Go 1.26.8+. Para gerar a imagem Docker você mesmo, veja o [guia de desenvolvimento](./docs/development_pt.md).

# 🌠 Capturas de tela

Estas capturas mostram a interface em chinês simplificado. O app também está disponível em chinês tradicional (Taiwan), inglês, japonês, coreano, russo, espanhol, português (Brasil) e turco; troque o idioma nas Configurações.



<p align="center"><i>Converse com um bot. As respostas renderizam Markdown e código, e o campo de mensagem mostra qual modelo está em uso.</i></p>



<p align="center"><i>O que o bot faz fica visível passo a passo. Tudo o que estiver fora do espaço de trabalho aguarda a sua aprovação.</i></p>



<p align="center"><i>Escolha qualquer modelo do Okinto para cada conversa. Tamanho do contexto, capacidades e preços de referência aparecem ao lado de cada um.</i></p>



<p align="center"><i>Memória, canais e sessões de cada bot em um só painel.</i></p>



<p align="center"><i>Sua conta Okinto dentro do app: saldo, uso e padrões.</i></p>



<p align="center"><i>Seis personagens para distinguir seus bots. Os olhos deles seguem o ponteiro.</i></p>

# 🌟 Principais recursos

## 🤖 Bots que fazem o trabalho

Um bot é mais do que uma janela de chat: ele tem uma persona, um modelo padrão, seu próprio espaço de trabalho e sua própria memória.

- **Quantos você precisar**, cada um com sua própria persona, modelo, espaço de trabalho e avatar.
- **Você define cada bot.** Uma persona é só um texto, e os templates são apenas um ponto de partida. Os seis avatares mudam a aparência do bot, não o que ele consegue fazer.
- **Trabalho real com arquivos.** Os bots leem e gravam arquivos, executam comandos em um sandbox e enviam os resultados de volta ao chat como arquivos.
- **Três predefinições de permissão por bot.** *Somente leitura*, *Gravação no espaço de trabalho* (o padrão: grava dentro da pasta do próprio bot e pergunta antes de gravar fora do espaço de trabalho) e *Acesso total* (sem sandbox; mesmo com acesso total, pergunta antes de excluir uma pasta inteira).
- **Habilidades: instale, importe ou salve as suas.** Escolha uma habilidade na biblioteca em **Apps e habilidades**, envie ao bot a instrução de instalação ou o link do GitHub e confirme o cartão; ou importe um ZIP que contenha `SKILL.md` em **Configurações do bot → Habilidades** (uma habilidade por ZIP, até 20 MB). Quando um bot faz algo do jeito certo, diga “salvar como habilidade” ou envie `/skill` e confirme o rascunho para guardar em Minhas habilidades, usar em vários bots, exportar como ZIP ou agendar. As mudanças valem depois que o trabalho atual termina. [Guia de habilidades](./docs/skills_pt.md).
- **Cartões de aprovação, sem surpresas.** Ações que gravam fora do espaço de trabalho param e aguardam a sua resposta.
- **Aviso após reiniciar.** Uma mensagem que ainda estava em andamento quando o app foi fechado ou travou é sinalizada na conversa na próxima inicialização, para que você possa enviá-la de novo; nada é refeito por conta própria.
- **Conversas em grupo.** Crie um grupo e adicione alguns bots. Responde quem você mencionar com @; sem @, continua o bot que respondeu por último. Os bots também podem mencionar outro membro com @ para passar a vez. Cada bot mantém seu próprio modelo, espaço de trabalho e memória, e os custos são contabilizados por bot.
- **Bots que trocam mensagens.** No app, diga a um bot «passa isso para B»: B trabalha em segundo plano com o próprio modelo, permissões e orçamento e responde ao terminar, e o primeiro bot confere o resultado antes de contar para você. B pede aprovações na mesma conversa com o nome dele, e você pode ler a troca entre eles quando quiser. É preciso entrar na Okinto, com os dois bots em modelos da Okinto.
- **Pesquise o histórico de conversas.** Pesquise pela barra lateral todas as mensagens salvas no seu dispositivo, filtre por bot, conversa, canal ou data e vá direto à mensagem original. `Ctrl/Cmd+Shift+F` abre a pesquisa global; `Ctrl/Cmd+F` pesquisa no chat atual. As pesquisas não chamam nenhum modelo. Antes de você digitar, a janela de pesquisa lista os chats recentes por data.
- **Pastas de trabalho e ZIP.** No app de desktop, escolha uma pasta acima da caixa de mensagem e o bot lê e edita os arquivos onde estão (com acesso ao espaço de trabalho, mudanças dentro dessa pasta não pedem aprovação a cada vez); arraste um ZIP para a conversa e o bot o extrai com segurança quando você disser o que fazer.
- **Imagens como referências para gerar.** Com a conta do Okinto conectada, adicione imagens a um chat e ligue “Usar como referências para gerar imagens”: o modelo escolhido no canto inferior direito gera uma nova imagem a partir delas. Você também pode escolher um modelo de geração de imagens e criar uma imagem com uma frase. Se algo impedir, uma nota acima da caixa de mensagem explica o motivo.
- **Importar habilidades deste computador.** O app para desktop encontra as habilidades que Claude Code, Codex, Cursor e ferramentas parecidas instalaram neste computador e, depois de uma revisão, importa tudo de uma vez para Minha biblioteca de habilidades; a biblioteca guarda uma cópia de cada habilidade e cada bot decide se a ativa.
- **Fórmulas e diagramas.** As respostas mostram fórmulas LaTeX, diagramas Mermaid, código colorido, avisos e notas de rodapé; você pode copiar o código de uma fórmula e ampliar um diagrama.
- **Comandos de barra** como `/model` e `/reset` funcionam no app e em todos os canais de chat. Em um canal de chat, `/bot` troca para outro bot.



## 🧩 Bots prontos

Se você não quiser escrever uma persona, use um bot pronto da página Descobrir. Cada um tem sua própria interface. Ao abrir um deles, você vê um exemplo, e ele só é instalado quando você envia a primeira mensagem.

Os bots oficiais incluem no instalador suas interfaces, exemplos, personas e habilidades. A primeira visualização e a instalação não exigem baixar pacotes de bots. As atualizações vêm com as versões do app e preservam os dados dos projetos existentes. As chamadas aos modelos e a pesquisa online ainda precisam de conexão com a internet. Cada bot é um espaço de trabalho no estilo desktop: seus trabalhos ficam listados à esquerda e o conteúdo à direita, Novo abre um formulário guiado curto, a barra superior alterna para o chat completo e o campo de mensagem tem o seletor de modelos.

- **Pesquisa de empresas:** Pesquisa de empresas no seu computador, com resumos que citam as fontes e relatórios em PDF.
- **PPT Master:** Transforme documentos ou temas em slides editáveis, ou edite apresentações que você já tem.
- **Estúdio de cinema:** Vídeos curtos e séries: roteiro, storyboard, narração, edição e versão final.
- **Ações dos EUA:** Pesquise empresas listadas nos EUA a partir dos documentos protocolados na SEC, com cada número rastreável.

O Estúdio de cinema exige o okbot 0.1.23 ou posterior, Python 3.10+ e FFmpeg (incluindo o ffprobe) no seu dispositivo. As imagens e os vídeos de IA usam o Okinto e são cobrados pelo uso; projetos e mídias ficam no seu dispositivo.

Veja os detalhes na [página de bots do nosso site](https://github.com/wmn1525/AnyModelBot).

## ⏳ Trabalha em segundo plano e só chama você quando necessário

- **Tarefas em segundo plano.** Para trabalhos que levam algum tempo (uma pesquisa, um relatório, organizar arquivos), ou quando você diz “faça em segundo plano”, o bot inicia uma tarefa em segundo plano e você continua conversando. O resultado volta para a conversa que o pediu.
- **Acompanhamento.** Cite o resultado no WeChat, ou responda a ele no Feishu, para continuar falando com aquela tarefa.
- **Regras.** “Todo dia às 8 da manhã, confira o preço de X e me avise se cair abaixo de 200” vira uma regra que verifica nos horários definidos e só avisa você quando algo importa. Para ver como ela se comporta antes, diga “observe primeiro”: ela registra o que teria dito, sem enviar nada nem alterar arquivos. Quando estiver tudo certo, mude para agir.
- **Precisa de você.** Tudo o que qualquer bot está esperando de você — uma resposta, uma aprovação ou uma nova tentativa — fica em uma única linha da barra lateral, que só aparece quando algo precisa de você. O grupo Tarefas do painel de informações lista as tarefas e as regras do bot, com cada etapa visível.
- **Silencioso por padrão.** Só resultados, decisões e falhas são enviados, nunca o progresso. O horário de silêncio vai das 22:00 às 08:00, e as mensagens espontâneas têm um limite diário (3 no WeChat, 5 nos outros canais); o restante é reunido em uma só.
- **Orçamentos.** Cada tarefa e cada regra têm um orçamento (1 dólar americano por tarefa; 0,10 por execução de regra e 3 por mês), e o trabalho para e pergunta quando ele acaba. Altere os valores nos detalhes da tarefa e no editor de regras.
- **Pause quando quiser.** Um único botão em Configurações do bot › Mensagens proativas pausa o trabalho em segundo plano; o chat continua normalmente.
- **Faz a limpeza sozinho.** Tarefas e logs de execução são mantidos por 30 dias. Uma pasta de tarefa sem uso por 30 dias é excluída sem perguntar; os detalhes da tarefa mostram a data, e Manter a preserva. Os logs de execução podem ser exportados em Markdown.

O runtime é construído sobre o [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness), e o design se inspira no [protótipo de superagente](https://github.com/deepseek-ai/dsh-superagent-prototype) da DeepSeek. A história completa, em chinês: [okbot 超级智能体](./docs/blog/superagent.md).

## 🖥️ Opera o seu computador e cria imagens e vídeos

- **O uso do computador** funciona com o [Cua Driver](https://github.com/trycua/cua) incluído. Por padrão, as ações são executadas automaticamente. Mude um bot para *perguntar antes de alterar a tela*, e cada clique e cada tecla vão aguardar você. Ler a tela nunca exige aprovação. No macOS, o uso do computador é um recurso Beta: as permissões de Acessibilidade e Gravação de Tela só são solicitadas quando um bot precisa delas pela primeira vez, e o chat explica qual está faltando.
- **A geração de imagens e vídeos** começa na hora, adotando a interpretação mais razoável de um pedido vago. Ela só pergunta antes quando o custo estimado passa de 0,50 dólar americano, para que você veja o modelo e o prompt e possa trocar o modelo na hora. Para ser consultado todas as vezes, ative essa opção nas configurações do bot.





## 🌐 Qualquer modelo, via Okinto ou APIs oficiais

- **Entre uma vez** e seus modelos do Okinto aparecem automaticamente.
- **Ou use suas próprias chaves de API oficiais.** OpenAI, Anthropic, Google Gemini, xAI, DeepSeek, Kimi, GLM, Qwen, MiniMax e Mistral são suportados. As chaves ficam no seu dispositivo, as requisições vão direto ao provedor sem passar pelo Okinto, e quem cobra é o provedor. Por enquanto, a geração de imagens e vídeos só está disponível pelo Okinto.
- **Um seletor para tudo.** GPT, Claude, Gemini, Grok, DeepSeek, Kimi, GLM e outros, cada um com tamanho do contexto, etiquetas de capacidades e preço de referência.
- **Troque por conversa** ou defina um padrão por bot. Trabalhos internos, como organizar a memória e as transições de contexto, podem usar um modelo próprio, separado.
- **Três domínios de API.** Escolha `api.okinto.com`, `origin.api.okinto.com` ou `cf.api.okinto.com` e compare os tempos de resposta nas Configurações; o okbot nunca troca de domínio automaticamente.
- **Pagamento por uso.** Saldo da carteira, lembretes de saldo baixo, uso diário e chaves com orçamento por bot já vêm integrados. O okbot em si não cobra assinatura.





## 🧠 Memória e acesso de qualquer lugar

- **Memória que permanece.** O que é sobre você fica em Sobre mim, compartilhado por todos os seus bots: diga uma vez e todos sabem, e dá para ver, editar ou desfazer nas Configurações. Os bots perguntam antes de salvar endereço, telefone ou e-mail. Cada bot e grupo também tem sua própria memória, guardada em Markdown e mantida separada. Conteúdo que pareça senha ou chave não é salvo.
- **Chats longos continuam utilizáveis.** Um gestor de contexto compacta a conversa ou começa um novo trecho com um resumo de transição antes que a janela de contexto fique cheia.
- **Contas compartilhadas por todos os bots.** Adicione as contas de chat do WeChat, Feishu, Telegram, Slack, Discord e WhatsApp uma única vez em Configurações › Canais de chat. Todos os bots as compartilham, e cada canal pode ter várias contas com apelidos. Envie `/bot name` uma vez em um app de chat para falar com outro bot.
- **Conectar apps.** O item Apps e habilidades no menu do avatar traz conectores para Feishu, Tencent Docs, DingTalk, Amap, Yuque, Notion, GitHub, Linear, Atlassian e Canva, e você pode adicionar conectores MCP personalizados (servidores remotos ou comandos locais). Conecte uma vez e todos os bots podem usar por padrão; restrinja por bot e por ferramenta. Ferramentas somente leitura rodam na hora, gravações perguntam antes, e exclusões ou qualquer envio para outras pessoas sempre perguntam.
- **WeChat e Feishu.** Escaneie um QR code para conectar o WeChat ou conecte um bot do Feishu com cartões de resposta em streaming. O WeChat também transmite imagens e arquivos.
- **Telegram, Slack e Discord.** Cole um token em Configurações › Canais de chat. Não é preciso endereço público. As respostas aparecem enquanto são escritas, e imagens e arquivos funcionam nos dois sentidos. Por enquanto, só mensagens diretas, e aprovações e perguntas são respondidas por texto.
- **WhatsApp.** Escaneie um QR code com o WhatsApp do celular para conectar. Não é preciso endereço público. Converse com o bot na sua conversa com você mesmo (o contato marcado como “você”), com imagens e arquivos também; por padrão, ele só responde a você. Não é uma API oficial para bots, e o WhatsApp pode restringir algumas contas.
- **Mensagens de voz.** Mande um áudio no WhatsApp, Telegram, Discord ou Slack e o bot recebe como texto. O WeChat usa a transcrição da própria plataforma.
- **Quatro formas de executar.** App de desktop, linha de comando, Docker ou o console web local em `127.0.0.1:3600`.





## 🔒 Local em primeiro lugar e agradável aos olhos

- **Seus dados ficam com você.** Conversas, memória, arquivos e chaves de API são armazenados no seu dispositivo. O console local só escuta em `127.0.0.1` e só abre com um token de acesso (o app de desktop gera um novo a cada inicialização).
- **Quem manda é você.** Por padrão, um bot só responde ao proprietário (a conta do WeChat ou do WhatsApp que escaneou o QR code; no Feishu, Telegram, Slack e Discord, a primeira pessoa que enviar uma mensagem depois que você o conectar, ou seja, você) e às pessoas que você permitir. Qualquer outra pessoa recebe um aviso de uma linha e nenhum modelo é chamado; você libera o acesso pelo painel de informações ou respondendo `yes <code>` no chat.
- **As respostas não se perdem.** Cada resposta é salva localmente antes de ser enviada; erros de rede geram novas tentativas, o envio é retomado depois de reiniciar e, quando a janela de 24 horas do WeChat já fechou, a resposta espera e chega junto com a sua próxima mensagem.
- **Estatísticas de uso que você vê e pode desligar.** Por padrão, o app envia um relatório de uso anônimo por dia: quantas vezes cada recurso foi usado e se funcionou, sem conversas, arquivos nem conta. Em Configurações › Privacidade e segurança você vê o conteúdo exato e pode desativá-lo, e também com a variável de ambiente `AMB_TELEMETRY=0`; veja [docs/privacy_pt.md](./docs/privacy_pt.md#anonymous-usage-statistics). A telemetria do driver de uso do computador incluído está desativada, e o gateway integrado roda com a atualização automática desativada.
- **Atualizações no app.** A partir da 0.1.29, os apps de desktop instalados ativam por padrão Configurações → Geral → Baixar atualizações automaticamente. As novas versões são baixadas em segundo plano e oferecem Reiniciar e atualizar quando ficam prontas. A instalação exige o seu clique e nenhuma tarefa em execução; desative a opção para baixar manualmente. Quem usa a 0.1.28 ou anterior precisa instalar manualmente a 0.1.29 ou posterior uma vez. Implantações via Docker e a partir do código-fonte continuam sendo atualizadas manualmente. A partir da 0.1.30, a primeira inicialização após uma atualização mostra o que mudou, o botão de atualização ao lado da conta na barra lateral baixa a atualização e permite reiniciar para instalá-la quando estiver pronta, e o registro de alterações está sempre em Configurações → Sobre.
- **Claro, escuro ou igual ao sistema.** Seis personagens de bot, e os olhos deles seguem o ponteiro.
- **Bandeja e inicialização automática.** Feche a janela para escondê-la na bandeja do sistema; a inicialização automática está disponível no macOS e no Windows.



> [!NOTE]
> Os recursos dependem do modelo que você escolher, do seu sistema operacional e das permissões que você conceder. O uso do computador exige uma sessão de desktop, e no macOS ele está em Beta. As requisições aos modelos vão para o provedor que você escolher (diretamente com sua própria chave de API oficial; caso contrário, pelo Okinto); veja [Como funciona e privacidade](#-como-funciona-e-privacidade).

# 🆚 okbot vs. Grok Bot, OpenAI dots e Claude Duet

No segundo semestre de 2026, o [Grok Bot](https://x.ai/bot) da xAI, o [dots](https://openai.com/index/introducing-dots/) da OpenAI e o Claude Duet da Anthropic foram lançados um após o outro. Eles também trabalham por você em segundo plano e consultam você quando a decisão é sua. O okbot faz o mesmo tipo de trabalho de outra forma: é de código aberto, roda no seu próprio dispositivo e funciona com uma grande variedade de modelos.

| | okbot | Grok Bot | OpenAI dots | Claude Duet |
| :--- | :--- | :--- | :--- | :--- |
| Código aberto | ✅ MIT | — | — | — |
| Onde roda | No seu próprio computador ou servidor | Computador na nuvem da xAI | Computador na nuvem da OpenAI | Nuvem da Anthropic |
| Modelos | GPT, Claude, Gemini, Grok e outros (via Okinto ou APIs oficiais) | Principalmente os modelos Grok da xAI | Modelos da OpenAI | Claude (Opus 5.5) |
| Custo | App grátis, modelos cobrados por token | Assinatura | Assinatura ChatGPT Pro / Business Premium | Assinatura Claude Pro / Max |
| Onde você acessa | App de desktop (Windows, macOS, Linux), Docker, WeChat, Feishu, Telegram, Slack, Discord, WhatsApp | App de desktop, iPhone | ChatGPT, Slack, Teams | iOS, Android, claude.ai |
| Disponibilidade | Pode ser baixado agora | Beta | Mercados selecionados | Prévia de pesquisa, lista de espera nos EUA |

O okbot também trabalha em segundo plano: uma tarefa que você delegar pode terminar em segundo plano e enviar o resultado para o seu app de chat, e tudo o que precisa da sua aprovação ou resposta aparece em “Precisa de você” na barra lateral. Cada passo que um bot dá fica visível, e qualquer coisa fora do espaço de trabalho pergunta antes.

> [!NOTE]
> As informações sobre os outros produtos vêm de reportagens públicas até outubro de 2026 e podem ter mudado; consulte as informações oficiais de cada fornecedor. Grok Bot, dots e Claude Duet são produtos e marcas comerciais da xAI, da OpenAI e da Anthropic, respectivamente. O okbot não tem vínculo com essas empresas.

# 🔐 Como funciona e privacidade



| Fica no seu dispositivo | Sai do seu dispositivo |
| :--- | :--- |
| Conversas e sessões (banco de dados SQLite local) | Os prompts, arquivos e resultados de ferramentas de que um modelo precisa para responder, enviados ao provedor que você escolheu (diretamente com sua própria chave de API oficial; caso contrário, pelo Okinto) |
| Memória (arquivos Markdown) | Capturas de tela, quando você pede a um bot que olhe a sua tela (uso do computador) |
| Arquivos no espaço de trabalho de cada bot | Mensagens que você troca pelos canais de chat, que passam por essas plataformas |
| Sua chave de API e seus tokens de login | Seu login no Okinto, que acontece em api.okinto.com |
| Conectar apps | Depois que você conecta apps (Feishu, Notion, GitHub etc.) ou adiciona um conector MCP personalizado, os bots leem e gravam o conteúdo deles, e o que leem também entra nas requisições aos modelos |

O Okinto mantém logs das requisições; a [Central de Confiança](https://api.okinto.com) dele explica o que é guardado e por quanto tempo. Não afirmamos que seus dados estão livres de qualquer risco: tudo o que você envia a um modelo sai do seu dispositivo. O inventário completo está em [docs/privacy_pt.md](./docs/privacy_pt.md).



| Camada | Tecnologia |
| :--- | :--- |
| Interface | Preact + htm, sem etapa de build |
| Backend | Node.js 22.13+, TypeScript, `node:sqlite` |
| Shell de desktop | Electron, com ícone na bandeja do sistema |
| Gateway de modelos | [magpie](https://github.com/yetone/magpie) (Go, MIT), incluído e iniciado pelo app |
| Runtime de agentes | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (MIT), executado como processo separado |
| Uso do computador | [Cua Driver](https://github.com/trycua/cua), incluído |
| Canais | Feishu (conexão persistente + cartões em streaming), WeChat (iLink), Telegram (long polling), Slack (Socket Mode), Discord (Gateway), WhatsApp (dispositivo conectado, Baileys) |
| Conectar apps | Conectores integrados: Feishu, Tencent Docs, DingTalk, Amap, Yuque, Notion, GitHub, Linear, Atlassian, Canva; MCP personalizado: Streamable HTTP (compatível com SSE), comandos locais |
| Testes e CI | Vitest, GitHub Actions |

# 📝 Roadmap

Direções que estamos explorando. Não são promessas, e a ordem não é um cronograma. Para saber o que mudou em cada versão, veja o [registro de alterações](./CHANGELOG_pt.md).

- [x] **Tarefas agendadas**: permitir que um bot execute trabalhos em horários definidos (lançado como regras, acima).
- [x] **Conversas em grupo no app**: crie um grupo no app e converse com vários bots ao mesmo tempo.
- [ ] **Conversas em grupo nos canais de chat**: hoje os canais de chat atendem conversas individuais.
- [x] **Interface multilíngue**: o app está disponível em chinês simplificado, chinês tradicional (Taiwan), inglês, japonês, coreano, russo, espanhol, português (Brasil) e turco; troque o idioma nas Configurações.
- [ ] **Uso do computador no macOS**: validar o modo direto em mais máquinas reais e tirá-lo do Beta.
- [ ] **E-mail, calendário e gatilhos de eventos**: conectar contas de e-mail e calendário e permitir que as regras sejam executadas no momento em que algo acontece (uma mensagem de determinada pessoa, uma reunião prestes a começar), e não só em horários definidos. Execuções disparadas por conteúdo externo recebem permissões mais restritas, para que um texto escrito por outra pessoa não possa dar ordens ao seu bot.
- [ ] **Hospedagem sempre ativa, backup e migração**: as regras não rodam enquanto o computador está desligado. Permitir que qualquer pessoa implante no próprio servidor com um clique, leve para lá seus chats, memória e contas, e faça backup e restauração.
- [ ] **Adicionar seus próprios servidores MCP**: hoje você só pode usar as ferramentas e contas integradas. Abrir essa possibilidade permite que você mesmo conecte serviços como GitHub e Linear.
- [ ] **Bots trabalhando juntos**: permitir que um bot passe trabalho para outro, por exemplo redigir e revisar com modelos diferentes, com os custos contabilizados separadamente.
- [x] **Transcrição de mensagens de voz**: as mensagens de voz do WhatsApp, Telegram, Discord e Slack chegam ao bot como texto; o WeChat depende da transcrição da própria plataforma.
- [ ] **Um app de celular independente**: hoje você acessa seus bots pelo WeChat, Feishu, Telegram, Slack, Discord ou WhatsApp.

Tem outra ideia? Abra uma [issue](https://github.com/wmn1525/AnyModelBot/issues) ou inicie uma [discussão](https://github.com/wmn1525/AnyModelBot/discussions). Os itens que assumimos são acompanhados com o rótulo [`roadmap`](https://github.com/wmn1525/AnyModelBot/labels/roadmap).

# 🤝 Como contribuir

Relatos de bugs, correções, documentação e ideias são todos bem-vindos.

1. Primeiro, confira as [issues](https://github.com/wmn1525/AnyModelBot/issues) e as [discussões](https://github.com/wmn1525/AnyModelBot/discussions) existentes. Issues com o rótulo [`good first issue`](https://github.com/wmn1525/AnyModelBot/labels/good%20first%20issue) são um bom ponto de partida.
2. Faça um fork do repositório e crie um branch a partir do `master`.
3. Rode localmente e faça sua alteração:

   ```bash
   npm install
   npm run setup          # baixa e compila o gateway incluído
   npm run electron:dev   # app de desktop em modo de desenvolvimento
   npm run typecheck && npm test
   ```

4. Abra um pull request para o `master` e descreva o que mudou e por quê. Para qualquer coisa maior que uma pequena correção, abra uma issue antes para combinarmos a abordagem.

Leia o [guia de contribuição](./CONTRIBUTING_pt.md) completo. Para relatar um problema de segurança, siga a [política de segurança](./SECURITY_pt.md) em vez de abrir uma issue pública.

# 🔗 Projetos relacionados

- [Okinto](https://api.okinto.com): o gateway de APIs de IA por trás dos modelos do okbot.
- [magpie](https://github.com/yetone/magpie): o gateway em Go incluído no app (MIT).
- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness): o runtime de agentes (MIT).
- [Cua](https://github.com/trycua/cua): o driver de uso do computador.
- [kimi-computer-use](https://github.com/songkeys/kimi-computer-use): a ponte de uso do computador no macOS.
- [openclaw-weixin](https://github.com/Tencent/openclaw-weixin): a implementação do canal do WeChat que portamos (MIT).
- [DS Bot](https://github.com/Fei2411/DS-Bot): a referência de design do nosso gestor de memória e contexto (Apache-2.0).

Licenças e avisos completos: [THIRD_PARTY_NOTICES_pt.md](./THIRD_PARTY_NOTICES_pt.md).

# 💬 Comunidade

- **Perguntas e ideias:** [GitHub Discussions](https://github.com/wmn1525/AnyModelBot/discussions)
- **Bugs e pedidos de recursos:** [GitHub Issues](https://github.com/wmn1525/AnyModelBot/issues)
- **E-mail:** [support@anymodel.bot](mailto:support@anymodel.bot)
- **Novidades do Okinto:** [@modelflare_dev no X](https://x.com/modelflare_dev)

# 🚀 Colaboradores

<a href="https://github.com/wmn1525/AnyModelBot/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=wmn1525/AnyModelBot" alt="Colaboradores do okbot" />
</a>

# ⭐️ Histórico de estrelas

<img alt="Histórico de estrelas do okbot" src="https://api.star-history.com/svg?repos=wmn1525/AnyModelBot&amp;type=Date" width="100%" />


<a href="https://www.star-history.com/#wmn1525/AnyModelBot&Date">

</a>

# 📜 Licença

O okbot é distribuído sob a [Licença MIT](./LICENSE). Os softwares de terceiros incluídos mantêm suas próprias licenças; veja [THIRD_PARTY_NOTICES_pt.md](./THIRD_PARTY_NOTICES_pt.md) e a pasta [`LICENSES/`](./LICENSES).

<!-- link & badge references -->
[release-shield]: https://img.shields.io/github/v/release/wmn1525/AnyModelBot?include_prereleases&label=release&logo=data:image/svg%2bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDAgMTAwIj48cmVjdCB4PSIzIiB5PSI5IiB3aWR0aD0iOTQiIGhlaWdodD0iODIiIHJ4PSIzNiIgZmlsbD0iI2Q3ZmYwMCIvPjxyZWN0IHg9IjI5IiB5PSIzNiIgd2lkdGg9IjEzIiBoZWlnaHQ9IjI4IiByeD0iNi41IiBmaWxsPSIjMTYxYTAwIi8+PHJlY3QgeD0iNTgiIHk9IjM2IiB3aWR0aD0iMTMiIGhlaWdodD0iMjgiIHJ4PSI2LjUiIGZpbGw9IiMxNjFhMDAiLz48L3N2Zz4=&style=flat-square&labelColor=161a00&color=d7ff00
[downloads-shield]: https://img.shields.io/github/downloads/wmn1525/AnyModelBot/total?logo=github&logoColor=d7ff00&style=flat-square&labelColor=161a00&color=d7ff00
[stars-shield]: https://img.shields.io/github/stars/wmn1525/AnyModelBot?logo=github&logoColor=d7ff00&style=flat-square&labelColor=161a00&color=d7ff00
[license-shield]: https://img.shields.io/github/license/wmn1525/AnyModelBot?logo=opensourceinitiative&logoColor=d7ff00&style=flat-square&labelColor=161a00&color=d7ff00
[ci-shield]: https://img.shields.io/github/actions/workflow/status/wmn1525/AnyModelBot/ci.yml?branch=master&label=CI&logo=githubactions&logoColor=d7ff00&style=flat-square&labelColor=161a00&color=d7ff00
[platform-shield]: https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Docker-d7ff00?style=flat-square&labelColor=161a00
[pricing-shield]: https://img.shields.io/badge/pricing-pay--as--you--go-d7ff00?style=flat-square&labelColor=161a00
[okinto-shield]: https://img.shields.io/badge/okinto-%E4%B8%AD%E8%BD%AC-d7ff00?style=flat-square&labelColor=161a00
[win-badge]: https://img.shields.io/badge/Windows-161a00?style=for-the-badge&logo=data:image/svg%2bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI2Q3ZmYwMCI+PHJlY3QgeD0iMiIgeT0iMyIgd2lkdGg9IjkuNSIgaGVpZ2h0PSI4LjUiLz48cmVjdCB4PSIxMi41IiB5PSIzIiB3aWR0aD0iOS41IiBoZWlnaHQ9IjguNSIvPjxyZWN0IHg9IjIiIHk9IjEyLjUiIHdpZHRoPSI5LjUiIGhlaWdodD0iOC41Ii8+PHJlY3QgeD0iMTIuNSIgeT0iMTIuNSIgd2lkdGg9IjkuNSIgaGVpZ2h0PSI4LjUiLz48L3N2Zz4=
[mac-badge]: https://img.shields.io/badge/macOS-161a00?style=for-the-badge&logo=apple&logoColor=d7ff00
[linux-badge]: https://img.shields.io/badge/Linux-161a00?style=for-the-badge&logo=linux&logoColor=d7ff00

[releases-link]: https://github.com/wmn1525/AnyModelBot/releases
[stars-link]: https://github.com/wmn1525/AnyModelBot/stargazers
[license-link]: https://github.com/wmn1525/AnyModelBot/blob/master/LICENSE
[ci-link]: https://github.com/wmn1525/AnyModelBot/actions/workflows/ci.yml
[pricing-link]: https://api.okinto.com/pricing
[okinto-link]: https://api.okinto.com
> 连接应用与自定义 MCP、侧栏分组、右侧标签面板，以及西班牙语和葡萄牙语（巴西）；保留 Okinto 登录、余额、模型分组及生图适配。
