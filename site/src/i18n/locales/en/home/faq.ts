export default {
  "h2": "Questions.",
  "h2dim": "Straight answers.",
  "ask": "Got a question? Open it up.",
  "more": "Didn’t find it? Dig into the docs",
  "community": "Or ask in the community",
  "items": [
    {
      "q": "How do I add skills to a bot?",
      "a": "Four ways: copy an install prompt from the skill library in Apps & skills, or send the bot a skill's GitHub link, then confirm the card; import a ZIP containing a SKILL.md (up to 20 MB) under the bot's settings → Skills → Import ZIP; in the desktop app, import skills that Claude Code, Codex, Cursor and similar tools installed on this computer from My skill library → Import from this machine…, then turn them on for the bots that need them; or, once a bot gets something right, say \"save as skill\" or send /skill and confirm the draft card to keep it in My skills, where you can turn it on for other bots, export it as a ZIP or schedule it. Secrets are never written into a skill; the software and internet access a skill needs depend on the skill."
    },
    {
      "q": "How do I find an older conversation?",
      "a": "Search chat history from the sidebar, or press Ctrl/Cmd+Shift+F for global search and Ctrl/Cmd+F for the current chat. Filter by bot, conversation, channel or date, then select a result to jump to the message. Search only covers records stored on this device and makes no model calls."
    },
    {
      "q": "How is it different from Grok Bot, OpenAI dots or Claude Duet?",
      "a": "They are the same kind of always-on personal AI agent: it works for you in the background and checks in when a decision is yours. The difference: okbot is open source (MIT) and runs on your own computer or server. It works with GPT, Claude, Gemini, Grok and more; the app is free and models are billed per use, with no single vendor's subscription. The README on GitHub has a full comparison table. Grok Bot, dots and Claude Duet are products of xAI, OpenAI and Anthropic respectively; okbot is not affiliated with them."
    },
    {
      "q": "What's the difference between the six characters?",
      "a": "Only their names and looks. None of them has a fixed job. The avatar just helps you tell your bots apart at a glance. You choose the name, persona, model and workspace, and every bot can chat, do work on your computer and remember things. The app's templates are only a starting point: every word can be changed, or you can start from scratch."
    },
    {
      "q": "Is my data uploaded to your servers?",
      "a": "Chats and memory stay on your device. Model requests, including screen content during computer use, go through okinto or your configured official API. Gateway data handling follows its privacy policy."
    },
    {
      "q": "Does it work offline?",
      "a": "No. Models come from okinto or the providers' official APIs; local models aren't supported."
    },
    {
      "q": "Can I use it on my phone?",
      "a": "There's no standalone app yet; chat with it in WhatsApp, Slack, Telegram or Discord."
    },
    {
      "q": "Can one chat account talk to several bots?",
      "a": "Yes. Add the account once in Settings › Connections and every bot shares it. Each service can have several accounts, each with an alias. A default bot answers new chats; send /bot and a name once to switch, and that chat stays with the new bot. Send /bot to see your bots."
    },
    {
      "q": "Can bots work with my apps, such as Notion or GitHub?",
      "a": "Yes, once you connect them. Use Apps & skills in the avatar menu: GitHub, Notion, Linear, Atlassian and Canva are built in, and you can add custom MCP connectors. You can connect several accounts of the same app and ask any bot about them by number or alias. Read-only tools run right away, writes ask you first, and deletes or anything sent to other people always ask. Read-only bots can only read."
    },
    {
      "q": "I don't have a okinto account.",
      "a": "Register at api.okinto.com and create an API key, then sign in to okinto in okbot or enter the key. The default API endpoint is https://api.okinto.com/v1. Supported providers can also be configured with official API keys."
    },
    {
      "q": "Is computer use safe?",
      "a": "Limited to 24 whitelisted actions; runs automatically by default, switchable to ask before UI-changing actions; screen content goes to the model; try it on a dedicated machine or account first."
    },
    {
      "q": "How do I verify a download?",
      "a": "Each download lists a SHA-256; use Get-FileHash on Windows, shasum -a 256 on macOS/Linux. GitHub releases also include a SHA256SUMS file you can check in one go with sha256sum -c."
    },
    {
      "q": "Is the bot still there after I close the window?",
      "a": "Closing the window keeps it in the tray (optional launch at login); it's offline when the computer is off or asleep; use Docker for always-on."
    },
    {
      "q": "Do you collect telemetry?",
      "a": "What we can confirm: telemetry in the computer-use driver (Cua) is turned off and magpie's auto-update is disabled. See the data-flow diagram for how model requests travel. The code is MIT-licensed — read it yourself."
    },
    {
      "q": "Can I send files or use images as image-generation references?",
      "a": "Yes. In a one-to-one web chat, attach images and text files, or send ZIPs for safe inspection after describing the task; the desktop app also lets you choose a work folder. Signed-in Okinto users can use chat images as generation references when the selected model capabilities and image limits can be verified. Custom API keys are not supported for image references yet."
    },
  ]
};
