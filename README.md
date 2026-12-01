# 3D concept demos

Interactive [three.js](https://threejs.org/) tours of venues and hospitality in the Empordà, running in any modern browser.

**These are concept demos built from publicly available information. They are not official sites and do not represent paid client work.**

## See them live

The easiest way to view the work is the gallery (screenshots + one-click demos):

**[Open the live gallery](https://yahya-cblfe.github.io/demos-3d/)**

| Demo | Place | Live demo | Screenshot |
|---|---|---|---|
| [Mas Jofre](https://yahya-cblfe.github.io/demos-3d/mas-jofre/) | Pals, Empordà | [Open live demo](https://yahya-cblfe.github.io/demos-3d/mas-jofre/) | [![Mas Jofre](screenshots/mas-jofre.png)](https://yahya-cblfe.github.io/demos-3d/mas-jofre/) |
| [Mas Xibeques](https://yahya-cblfe.github.io/demos-3d/mas-xibeques/) | Bàscara, Empordà | [Open live demo](https://yahya-cblfe.github.io/demos-3d/mas-xibeques/) | [![Mas Xibeques](screenshots/mas-xibeques.png)](https://yahya-cblfe.github.io/demos-3d/mas-xibeques/) |
| [Hotel Horta d'en Rahola](https://yahya-cblfe.github.io/demos-3d/horta-rahola/) | Cadaqués | [Open live demo](https://yahya-cblfe.github.io/demos-3d/horta-rahola/) | [![Hotel Horta d'en Rahola](screenshots/horta-rahola.png)](https://yahya-cblfe.github.io/demos-3d/horta-rahola/) |
| [Mas Gelabert](https://yahya-cblfe.github.io/demos-3d/mas-gelabert/) | Pals, Costa Brava | [Open live demo](https://yahya-cblfe.github.io/demos-3d/mas-gelabert/) | [![Mas Gelabert](screenshots/mas-gelabert.png)](https://yahya-cblfe.github.io/demos-3d/mas-gelabert/) |
| [Prime Palau](https://yahya-cblfe.github.io/demos-3d/prime-palau/) | Palau-saverdera | [Open live demo](https://yahya-cblfe.github.io/demos-3d/prime-palau/) | [![Prime Palau](screenshots/prime-palau.png)](https://yahya-cblfe.github.io/demos-3d/prime-palau/) |
| [Hotel Empordà](https://yahya-cblfe.github.io/demos-3d/hotel-emporda/) | Figueres, Alt Empordà | [Open live demo](https://yahya-cblfe.github.io/demos-3d/hotel-emporda/) | [![Hotel Empordà](screenshots/hotel-emporda.png)](https://yahya-cblfe.github.io/demos-3d/hotel-emporda/) |
| [Casa Empordà (concept)](https://yahya-cblfe.github.io/demos-3d/casa-emporda/) | Alt Empordà (fictional concept house) | [Open live demo](https://yahya-cblfe.github.io/demos-3d/casa-emporda/) | [![Casa Empordà](screenshots/casa-emporda.png)](https://yahya-cblfe.github.io/demos-3d/casa-emporda/) |

Each demo is a self-contained static page (HTML + JavaScript + vendored three.js). Drag to orbit, use the on-screen viewpoints, and toggle layout or lighting where the UI offers it.

## What this shows

- Real-time 3D in the browser, with no install and no build step for visitors
- Shared three.js patterns for hospitality and venue storytelling (aerial views, walk-in cameras, hotspots)
- Public-information concept work aimed at local businesses in the Empordà and Costa Brava

## Run locally

```bash
python3 -m http.server 8080
```

Then open [http://localhost:8080](http://localhost:8080) for the gallery, or any folder such as `mas-jofre/`.

## License

Demo scenes, layout estimates and copy are unofficial reconstructions from public information. three.js and third-party textures remain under their own licenses.
