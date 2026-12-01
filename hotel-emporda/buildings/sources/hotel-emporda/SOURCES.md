# Hotel Empordà: sources (downloaded 2026-11-11)

All files here are reference data. Do not ship the third-party photos as textures.

The hotel is at about **42.2760 N, 2.9534 E** (Catastro building centroid). The coordinates
first given in the brief (42.2790, 2.9590) are about 600 m off and match nothing.

| File | Source / URL | Licence, attribution |
|---|---|---|
| `catastro-BU.Building.gml`, `catastro-BU.BuildingPart.gml` | Dirección General del Catastro, INSPIRE Buildings WFS: `http://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=WFS&version=2.0.0&request=GetFeature&typenames=BU.Building` (and `BU.BuildingPart`), `&srsname=EPSG::4326&bbox=<lat0>,<lon0>,<lat1>,<lon1>`. The bbox is in lat,lon order, with no CRS suffix. | Free reuse with attribution: "© Dirección General del Catastro" |
| `catastro-fachada.jpg` | Catastro facade photo for 6206601DG9860N: `https://ovc.catastro.meh.es/OVCServWeb/OVCWcfLibres/OVCFotoFachada.svc/RecuperarFotoFachadaGet?ReferenciaCatastral=6206601DG9860N` (EXIF date 2008-10-02) | © Dirección General del Catastro; reference only |
| `footprint.json` | Output of `node tools/footprint.mjs --lat 42.27595 --lon 2.95365 --bearing 342 --radius 60` (Catastro parts projected to local metres) | as above |
| `osm-overpass.json`, `osm-context.json` | OpenStreetMap through Overpass (`https://overpass-api.de/api/interpreter`): buildings, building:parts and roads near the hotel. OSM way 970122818 is the hotel (`building=hotel`, `building:levels=5`). | © OpenStreetMap contributors, ODbL 1.0 |
| `pnoa-ortho.jpg` | IGN PNOA orthophoto WMS: `https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&CRS=EPSG:4326&BBOX=42.27555,2.95311,42.27635,2.95419&WIDTH=900&HEIGHT=900&FORMAT=image/jpeg` | CC BY 4.0, "© Instituto Geográfico Nacional (PNOA)" |
| `photos/hotel/facade-img0182.jpg` | hotelemporda.com gallery: `https://www.hotelemporda.com/backoffice/images/135-img0182.jpg` (the same shot as `assets/photos/triple/facade-1.jpg`) | © Hotel Empordà (the client's own photo) |
| `photos/hotel/sign-oval-15a0513.jpg` | `https://www.hotelemporda.com/backoffice/images/15-15a0513.jpg`: the oval "Hotel Empordà" logo sign | © Hotel Empordà |
| `photos/mapillary/2017-07-01_*.jpg` | Wikimedia Commons copies of Mapillary street images by **yaron**, 2017-07-01 (1280 px thumbnails). Pages: `https://commons.wikimedia.org/wiki/File:Mapillary_(<id>,_aYRGBEfFcvQNgeDn8lPXrQ)_(yaron)_2017-07-01_<time>.jpg`; ids and positions are in `photos/mapillary/meta.json` and `urls.txt`. | CC BY-SA 4.0, "yaron / Mapillary, via Wikimedia Commons". Reference only, never textures. |

Key Mapillary frames:
- 41M56 and 41M58: the south facade with the SW stone pier and the west end wall, the rooftop "HOTEL Empordà" letters, and the "el motel" road sign.
- 41M30 and 41M34: from the SE on Avinguda de Perpinyà, showing the whole south facade, the rounded SE corner, the east facade, the attic and the SE canopy.

What failed or was not available:
- Catastro WFS with `srsname=EPSG::25831` and a lat/lon bbox, or with the `,urn:ogc:def:crs:...` bbox suffix: the service answers "No records founded".
- Mapillary's own API needs a token, so I used the Commons copies instead. KartaView was not tried.
- hotelemporda.com has only one exterior photo (img0182, the same as facade-1).
- Nominatim: the "Hotel Empordà" search returns other hotels. The address "170 Avinguda Salvador Dalí" resolves correctly (node 12628109024) and matches the "El Motel" restaurant node.

Room count (hotelemporda.com/es/, home page): "Nuestro Hotel Empordà de 42 habitaciones (39 habitaciones y 3 Suites)".
