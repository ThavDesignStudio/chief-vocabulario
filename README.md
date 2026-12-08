<p align="center"><img src="docs/icone.png" width="96" alt="Chief icon"></p>

<h1 align="center">Chief · Business vocabulary</h1>

<p align="center">One business term a day, brought by a 3D mascot that lives in the corner of your screen.<br>
<b>English</b> · <a href="#português">Português</a></p>

<p align="center">
  <a href="https://thavdesignstudio.github.io/chief-vocabulario/"><b>Try it in the browser</b></a> ·
  <a href="https://github.com/ThavDesignStudio/chief-vocabulario/releases/latest/download/Chief-Setup.exe">Windows</a> ·
  <a href="https://github.com/ThavDesignStudio/chief-vocabulario/releases/latest/download/Chief.apk">Android</a>
</p>

<p align="center"><img src="docs/chief.gif" width="300" alt="Chief showing up, waving and earning the golden helmet"></p>

## What it is

Chief is a small, free app to learn the vocabulary of business a little every day: EBITDA,
churn, BATNA, product-market fit, OKR and 230+ more terms across finance, marketing, sales,
strategy, management, startups, metrics and technology.

Each term comes with what it means and an everyday example from work. The app is in
**English and Brazilian Portuguese**: it follows your system language and you can switch it
in the menu.

<p align="center"><img src="docs/card-en.png" width="300" alt="Card of the term of the day"></p>

## How it works

1. The first time, you pick the time for your term (for example, 8 am).
2. At that time, Chief shows up in the corner of the screen and waves (on Android, you get an alert).
3. Click him: he puts on his glasses and the card of the day opens.
4. Got it? Tap **Got it**. He gives a thumbs up and leaves until tomorrow.

The previous days stay in the stack behind today's card, and you can save your favorite terms.

### Chief's mood

- **Days in a row with "Got it"**: he gets happy and sparkly. On a long streak he earns a golden
  helmet and sunglasses.
- **Days without opening**: he gets a bit sad, and after many days he shows up under a rain cloud.
  He cheers up again when you come back.

## Download

| | |
|---|---|
| **Windows** | [Chief-Setup.exe](https://github.com/ThavDesignStudio/chief-vocabulario/releases/latest/download/Chief-Setup.exe) |
| **Android** | [Chief.apk](https://github.com/ThavDesignStudio/chief-vocabulario/releases/latest/download/Chief.apk) |
| **Browser** | [thavdesignstudio.github.io/chief-vocabulario](https://thavdesignstudio.github.io/chief-vocabulario/) |

> **Windows:** the installer isn't digitally signed yet, so SmartScreen may say "Windows protected
> your PC". Click **More info**, then **Run anyway**.
>
> **Android:** the app isn't on the Play Store. Open the APK on your phone and, when asked, allow
> your browser or file manager to install unknown apps. The APK is signed and the release page
> lists its SHA-256 certificate fingerprint.

## Privacy

Chief doesn't use the internet. No account, no login, no data collection: your progress stays on
your device. To stop it, use **Pause** in the menu; to remove it, **Turn off or uninstall**.

## Build from source

Needs [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm start                 # desktop app (Electron)
node fonte/gerar.js       # regenerates app/index.html, celular/www and docs/ (browser version)
npm run dist:win          # Windows installer in dist/
```

`app/index.html`, `celular/www/` and `docs/` are generated from `fonte/template.html`,
`fonte/terms.js` (Portuguese) and `fonte/terms_en.js` (English): edit those, not the output.
The Android app is a [Capacitor](https://capacitorjs.com) project in `celular/`
(build with Gradle in `celular/android`; for a signed release, point the `CHIEF_CHAVE` environment variable to your own signing `.properties` file). The 3D mascot is modeled by script in Blender
(`mascote/blender/modelar.py`) and rendered with [three.js](https://threejs.org).

## Credits

Made by [THAV Design Studio](https://github.com/ThavDesignStudio). Term texts written for the app.
Licensed under the [MIT License](LICENSE).

---

## Português

O Chief é um app leve e gratuito para aprender o vocabulário do mundo dos negócios um pouco por
dia: EBITDA, churn, BATNA, product-market fit, OKR e mais 230 termos de finanças, marketing,
vendas, estratégia, gestão, startups, métricas e tecnologia. Cada termo vem com o que ele é e um
exemplo do dia a dia. O app está em **português e inglês**: segue o idioma do sistema e dá para
trocar no menu.

**Como funciona:** na primeira vez você escolhe o horário do seu termo. No horário, o Chief aparece
no canto da tela e acena (no Android, chega um aviso). Clicou nele, ele põe os óculos e o card do
dia abre. Entendeu? Toque em **Entendi**: ele faz joinha e vai embora até amanhã. Os dias
anteriores ficam na pilha atrás do card de hoje, e dá para salvar os termos favoritos. Com dias
seguidos de "Entendi" ele fica feliz e ganha capacete dourado; com dias sem abrir, fica tristinho.

**Baixar:** [Windows](https://github.com/ThavDesignStudio/chief-vocabulario/releases/latest/download/Chief-Setup.exe) ·
[Android](https://github.com/ThavDesignStudio/chief-vocabulario/releases/latest/download/Chief.apk) ·
[testar no navegador](https://thavdesignstudio.github.io/chief-vocabulario/)

> **Windows:** o instalador ainda não tem assinatura digital, então o SmartScreen pode mostrar
> "O Windows protegeu o computador". Clique em **Mais informações** e depois em **Executar assim mesmo**.
>
> **Android:** o app não está na Play Store. Abra o APK no celular e, quando pedir, permita que o
> navegador ou o gerenciador de arquivos instale apps desconhecidos.

**Privacidade:** o Chief não usa internet. Não tem conta, login nem coleta de dados: o progresso
fica só no seu aparelho.

Feito pela [THAV Design Studio](https://github.com/ThavDesignStudio). Textos dos termos escritos
para o app. Licença [MIT](LICENSE).
