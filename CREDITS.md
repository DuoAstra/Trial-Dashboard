# Nebula image credits and visualization notes

The dashboard's nebula viewer uses real astronomical images to guide the color and density of an **immersive artistic deep-space flight**. An adaptive 48–64³ RGBA cloud field inside a bounded ellipsoid combines image structure with dense procedural 3D clouds, then a WebGL2 raymarcher adds an exterior-to-exterior camera path, saturated color, layered emission, absorption, cinematic lighting, and world-space sparkling stars. This is not a measured 3D reconstruction, a velocity cube, or a prediction of the nebula's physical shape. The original 2D image remains available in the viewer.

All images are stored locally in `assets/nebulae/` so the viewer can work offline after the app shell has been cached. Images are resized for web use. The viewer adds dense volumetric clouds, saturated color, procedural depth, a sparkling starfield, and cinematic lighting; these alterations are identified here and in the viewer. No NASA, ESA, NOIRLab, or photographer endorsement is implied.

## Image credits

### Rosette Nebula — NGC 2237

- **Image:** Rosette Nebula Captured with DECam (`noirlab2424a`)
- **Credit:** CTIO/NOIRLab/DOE/NSF/AURA
- **Image processing:** T.A. Rector (University of Alaska Anchorage/NSF NOIRLab), D. de Martin & M. Zamani (NSF NOIRLab)
- **Source:** https://noirlab.edu/public/images/noirlab2424a/
- **License:** Creative Commons Attribution 4.0 International — https://creativecommons.org/licenses/by/4.0/
- **Changes:** Resized; dense volumetric clouds, saturated color, procedural depth, a sparkling starfield, and cinematic lighting added by Astro Dashboard.

### California Nebula — NGC 1499

- **Image:** Menkhib and the California Nebula (`PIA13108`), NASA Wide-field Infrared Survey Explorer (WISE)
- **Credit:** NASA/JPL-Caltech/UCLA
- **Source:** https://science.nasa.gov/photojournal/menkhib-and-the-california-nebula/
- **Usage:** NASA image-use guidelines — https://www.nasa.gov/nasa-brand-center/images-and-media/
- **Changes:** Resized; dense volumetric clouds, saturated color, procedural depth, a sparkling starfield, and cinematic lighting added by Astro Dashboard. Infrared colors are representative.

### Heart Nebula — IC 1805

- **Image:** Heart and Soul (`PIA13112`), NASA Wide-field Infrared Survey Explorer (WISE)
- **Credit:** NASA/JPL-Caltech/UCLA
- **Source:** https://science.nasa.gov/photojournal/heart-and-soul/
- **Usage:** NASA image-use guidelines — https://www.nasa.gov/nasa-brand-center/images-and-media/
- **Changes:** Resized; dense volumetric clouds, saturated color, procedural depth, a sparkling starfield, and cinematic lighting added by Astro Dashboard. This wide-field mosaic includes the Heart on the right and the Soul on the left; infrared colors are representative.

### Soul Nebula — IC 1848

- **Image:** Soul Nebula (`PIA13014`), NASA Wide-field Infrared Survey Explorer (WISE)
- **Credit:** NASA/JPL-Caltech/UCLA
- **Source:** https://science.nasa.gov/photojournal/soul-nebula/
- **Usage:** NASA image-use guidelines — https://www.nasa.gov/nasa-brand-center/images-and-media/
- **Changes:** Resized; dense volumetric clouds, saturated color, procedural depth, a sparkling starfield, and cinematic lighting added by Astro Dashboard. Infrared colors are representative.

### Horsehead Nebula — Barnard 33

- **Image:** New infrared view of the Horsehead Nebula (`heic1307a`)
- **Credit:** NASA, ESA, and the Hubble Heritage Team (AURA/STScI)
- **Source:** https://esahubble.org/images/heic1307a/
- **License:** ESA/Hubble Creative Commons Attribution 4.0 International — https://esahubble.org/copyright/ and https://creativecommons.org/licenses/by/4.0/
- **Changes:** Resized; dense volumetric clouds, saturated color, procedural depth, a sparkling starfield, and cinematic lighting added by Astro Dashboard.

### Orion Nebula — M42

- **Image:** Hubble's sharpest view of the Orion Nebula (`heic0601a`)
- **Credit:** NASA, ESA, M. Robberto ( Space Telescope Science Institute/ESA) and the Hubble Space Telescope Orion Treasury Project Team
- **Source:** https://esahubble.org/images/heic0601a/
- **License:** ESA/Hubble Creative Commons Attribution 4.0 International — https://esahubble.org/copyright/ and https://creativecommons.org/licenses/by/4.0/
- **Changes:** Resized; dense volumetric clouds, saturated color, procedural depth, a sparkling starfield, and cinematic lighting added by Astro Dashboard.

### Veil Nebula — NGC 6960/6992

- **Image:** Return to the Veil Nebula (`potw2113a`)
- **Credit:** ESA/Hubble & NASA, Z. Levay
- **Source:** https://esahubble.org/images/potw2113a/
- **License:** ESA/Hubble Creative Commons Attribution 4.0 International — https://esahubble.org/copyright/ and https://creativecommons.org/licenses/by/4.0/
- **Changes:** Resized; dense volumetric clouds, saturated color, procedural depth, a sparkling starfield, and cinematic lighting added by Astro Dashboard.

### North America Nebula — NGC 7000

- **Image:** North America Nebula in Different Lights (`PIA13845`)
- **Credit:** NASA/JPL-Caltech
- **Source:** https://science.nasa.gov/photojournal/north-america-nebula-in-different-lights/
- **Usage:** NASA image-use guidelines — https://www.nasa.gov/nasa-brand-center/images-and-media/
- **Changes:** Resized; dense volumetric clouds, saturated color, procedural depth, a sparkling starfield, and cinematic lighting added by Astro Dashboard. The source combines Digitized Sky Survey visible-light observations with Spitzer infrared observations; colors are representative.

### Crescent Nebula — NGC 6888

- **Image:** Mgławica Półksiężyc NGC 6888
- **Credit:** Wojciech Mazur
- **Source:** https://commons.wikimedia.org/wiki/File:Mg%C5%82awica_P%C3%B3%C5%82ksi%C4%99%C5%BCyc_NGC_6888.jpg
- **License:** Creative Commons Attribution 4.0 International — https://creativecommons.org/licenses/by/4.0/
- **Changes:** Resized; dense volumetric clouds, saturated color, procedural depth, a sparkling starfield, and cinematic lighting added by Astro Dashboard.

### Lagoon Nebula — M8

- **Image:** Hubble's 28th birthday picture: The Lagoon Nebula (`heic1808a`)
- **Credit:** NASA, ESA, STScI
- **Source:** https://esahubble.org/images/heic1808a/
- **License:** ESA/Hubble Creative Commons Attribution 4.0 International — https://esahubble.org/copyright/ and https://creativecommons.org/licenses/by/4.0/
- **Changes:** Resized; dense volumetric clouds, saturated color, procedural depth, a sparkling starfield, and cinematic lighting added by Astro Dashboard.

### Eagle Nebula — M16

- **Image:** New view of the Pillars of Creation — visible (`heic1501a`)
- **Credit:** NASA, ESA/Hubble and the Hubble Heritage Team
- **Source:** https://esahubble.org/images/heic1501a/
- **License:** ESA/Hubble Creative Commons Attribution 4.0 International — https://esahubble.org/copyright/ and https://creativecommons.org/licenses/by/4.0/
- **Changes:** Resized; dense volumetric clouds, saturated color, procedural depth, a sparkling starfield, and cinematic lighting added by Astro Dashboard. This image shows the Pillars of Creation within the Eagle Nebula.

### Flaming Star Nebula — IC 405

- **Image:** WISE Catches a Runaway Star in Flames (`PIA13447`)
- **Credit:** NASA/JPL-Caltech/UCLA
- **Source:** https://science.nasa.gov/photojournal/wise-catches-a-runaway-star-in-flames/
- **Usage:** NASA image-use guidelines — https://www.nasa.gov/nasa-brand-center/images-and-media/
- **Changes:** Resized; dense volumetric clouds, saturated color, procedural depth, a sparkling starfield, and cinematic lighting added by Astro Dashboard. Infrared colors are representative.

## Accuracy and privacy

- A bright pixel is not necessarily physically closer to the viewer. Cloud density, color, camera motion, stars, and depth are an artistic interpretation of image brightness and blurred structure plus procedural noise, not observational depth data.
- The viewer does not use or save your location. Target coordinates remain approximate J2000 catalog values, and observing-window calculations continue to use the existing in-memory forecast location.
- The only browser storage keys used by the dashboard remain `astroDashSettings`, `astroDashRedMode`, and `astroDashSessions`.
