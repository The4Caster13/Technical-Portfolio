// The photo series and the design projects. photography.html and design.html show them in full, and the
// Photography and 3D Modelling & Design projects (projects.js) give each one a piece.
// Files are web-sized copies in images/projects/photography/ and images/projects/design/ (the originals
// are in assets/). w, h: pixel size; color: the photo's average colour, for the carousel's backdrop.

export const photoSeries = [
  {
    id: 'smiskis',
    title: 'The Journey of the Smiskis',
    year: '2023',
    location: 'North York, ON',
    cover: 'smiskis/garden_nc.webp',
    description:
      'The Journey of the Smiski was a visual experiment in building emotion through space and posture. I approached each shot with a specific emotion or relationship in mind, and explored how scale, framing, and low light could communicate without text. The narrative is open-ended by design, allowing the viewer to project their own story onto the character’s journey.',
    photos: [
      { file: 'smiskis/garden_nc.webp', w: 2000, h: 1501, color: '#2f3f39', caption: 'I imagined this as a moment of rest or recovery. By placing the figures in dense greenery, I wanted to suggest refuge or shelter. The soft shadows and slight tilt of the scene were meant to create a sense of safety but also vulnerability.' },
      { file: 'smiskis/motherlove.webp', w: 2000, h: 1501, color: '#777589', caption: 'This scene was built to create a sudden, narrative tension. I positioned the figure near the foot to simulate a moment of danger. My goal was to play with motion and pause—creating a scene where the viewer could sense what might happen next.' },
      { file: 'smiskis/perseverance.webp', w: 2000, h: 1123, color: '#545461', caption: 'This was my attempt to explore entrapment or inertia. I positioned the Smiski in a limp, upside-down pose against rigid lines to evoke stillness, maybe even resignation. The harshness of the wire contrasts with the softness of the figure to heighten discomfort.' },
      { file: 'smiskis/resolve.webp', w: 2000, h: 1123, color: '#b0b5c2', caption: 'This setup was meant to feel strange and surreal. I placed the Smiski high in the branches to imply escape or detachment, letting the stark sky and tangled branches create tension. The visual imbalance mirrors the emotional ambiguity I wanted to convey.' },
      { file: 'smiskis/rest.webp', w: 2000, h: 1123, color: '#3e4e3e', caption: 'I placed the figure in a leaf deliberately to suggest fear or concealment. The idea was to visually connect nature with shelter, while the contrast in scale between subject and environment added a sense of fragility. I kept the aperture low to emphasize depth.' },
      { file: 'smiskis/sadness.webp', w: 2000, h: 1123, color: '#87879e', caption: 'I intended this to feel like a lookout or moment of reflection. The rusted post and background curvature were chosen to echo solitude and distance. The posture of the figure adds a quiet melancholy that I tried to emphasize by isolating it in the frame.' },
      { file: 'smiskis/unendinglove.webp', w: 2000, h: 1123, color: '#6f6f75', caption: 'This image was composed to mimic a quiet moment of protection. The pose and setting were planned to resemble a parent holding a child above a ledge. My goal was to create a tender but slightly tense scene using minimal props and natural terrain.' },
    ],
  },
  {
    id: 'sourpatch',
    title: 'Sour Patch Shenanigans',
    year: '2025',
    location: 'Muskoka, ON',
    cover: 'sourpatch/duo.webp',
    description:
      'This was my first planned photo series using a mirrorless camera. I chose Sour Patch Kids as a subject not just because they were available, but because I saw potential in building small narratives around them. Before each photo, I tried to imagine what emotion or story I wanted to show. I used this project to explore camera settings, framing, and the early stages of storytelling through still images.',
    photos: [
      { file: 'sourpatch/bag.webp', w: 2000, h: 1502, color: '#3f3c23', caption: 'I positioned the subject near its packaging to suggest a moment of reflection, as if it was returning to its origin. My intention was to use visual distance and focus to imply emotional distance. Though my technical control was still limited, I was beginning to plan with meaning in mind before pressing the shutter.' },
      { file: 'sourpatch/bottle.webp', w: 2000, h: 1502, color: '#48403a', caption: 'I intended to create a sense of being overlooked or trapped by placing the subject behind another object. The plastic water bottle became a barrier in the scene. Although I hadn’t yet mastered how to work with light and foreground distortion, I was beginning to compose photos with mood in mind.' },
      { file: 'sourpatch/solemn.webp', w: 2000, h: 1502, color: '#353433', caption: 'My goal here was to experiment with symmetry and central framing. I placed the candy directly in the middle to create balance and clarity, hoping the simplicity would be visually strong. I was beginning to treat the frame like a composition rather than just a snapshot.' },
      { file: 'sourpatch/duo.webp', w: 2000, h: 1502, color: '#3c3b39', caption: 'I wanted to capture an image that visualized connection and softness. The idea of love, even in a playful or symbolic form, felt worth exploring. I set up these candies to evoke that feeling, not yet knowing how to support the message through lighting or focus.' },
      { file: 'sourpatch/edge.webp', w: 2000, h: 1123, color: '#595b5b', caption: 'I placed the subject outside intentionally, wanting to contrast the bright candy with a colder, rough surface. The idea was to make something ordinary feel isolated and exposed. While I didn’t yet know how to adjust for lighting or detail, the concept came first.' },
      { file: 'sourpatch/screen.webp', w: 1502, h: 2000, color: '#21201f', caption: 'I set up this shot to show a subject facing a larger, unknowable presence — in this case, a glowing screen. My intention was to suggest vulnerability and scale, using blur to emphasize the unknown. I had only a rough sense of how depth of field worked, but I was thinking narratively.' },
    ],
  },
  {
    id: 'night',
    title: 'Nighttime Photography',
    year: '2023–2025',
    location: 'Toronto, ON',
    cover: 'night/miata.webp',
    description:
      'This series was built around the goal of understanding how light behaves at night. Before taking each photo, I thought carefully about shadows, artificial lighting, and colour to influence mood and narrative.',
    photos: [
      { file: 'night/burger.webp', w: 1123, h: 2000, color: '#2c241d', caption: 'This image was composed with balance in mind. I used the white car to reflect available light and the storefront as a fixed background to anchor the scene. My goal was to see if I could expose both the building and the car without blowing out either element. The result taught me how to manage highlights more carefully.' },
      { file: 'night/car.webp', w: 2000, h: 1123, color: '#1c1c1f', caption: 'I positioned this car to catch just enough ambient light to highlight its curves and textures. My goal was to use the environment as a light source rather than rely on flash. The darkness surrounding the car helped emphasize its form and created a quiet, cinematic feeling.' },
      { file: 'night/corvette.webp', w: 2000, h: 1123, color: '#182331', caption: 'I positioned the car at the edge of the frame to emphasize motion and suspense. The overhead lights were used to draw the eye toward the vanishing point in the distance. I chose this location to test how reflective surfaces and empty space could work together to create a sense of quiet tension. The contrast between the taillights and the surrounding blue shadows helped define the mood I wanted.' },
      { file: 'night/markham.webp', w: 1123, h: 2000, color: '#080d14', caption: 'I took this shot to test how isolated signage could become the focal point in an otherwise empty scene. The structure was intentionally framed to show symmetry while the dark surroundings were used to keep the viewer’s focus on the light. My goal was to create a quiet, almost eerie urban atmosphere.' },
      { file: 'night/miata.webp', w: 2000, h: 1123, color: '#280c07', caption: 'I selected this subject because of its color. I wanted to see how red would behave under weak ambient lighting. The background was chosen to create a mirrored glow, giving the photo a soft but deliberate pop of color. My focus here was experimenting with how hue interacts with darkness.' },
      { file: 'night/sign.webp', w: 1123, h: 2000, color: '#151811', caption: 'I designed this shot around the contrast between harsh artificial light and surrounding darkness. Placing the subject beneath the brightest point emphasized isolation. The ‘Yield’ sign above was chosen intentionally to add symbolic tension. This image allowed me to explore how light and spatial balance could create a story.' },
      { file: 'night/train.webp', w: 1123, h: 2000, color: '#221106', caption: 'I planned this shot to explore depth through perspective. The yellow line and repeating lights drew the viewer’s eye down the track. I chose this location to test how minimal lighting could still build narrative. The mood I was aiming for was quiet, distant, and reflective.' },
    ],
  },
  {
    id: 'beginnings',
    title: 'Rough Beginnings',
    year: '2022',
    location: 'New York, NY',
    cover: 'start/blur.webp',
    description:
      'These photos capture my earliest steps into photography — a phase of trial and error, unintentional compositions, and happy mistakes. Each image taught me something new and nudged me closer to seeing the world with intention.',
    photos: [
      { file: 'start/blur.webp', w: 1500, h: 2000, color: '#6c625e', caption: 'I was drawn to the reflections and lights in the rain, but didn’t fully understand how to control exposure or frame dynamic subjects. The blur was accidental, yet it ended up being the most interesting part. This photo taught me that mistakes can be expressive.' },
      { file: 'start/gold.webp', w: 1500, h: 2000, color: '#7c7d7d', caption: '' },
      { file: 'start/moving.webp', w: 2000, h: 1500, color: '#24221d', caption: 'I didn’t plan for the motion blur, but the bus was just moving too fast. In hindsight, this happy accident made the image feel alive. At the time, I didn’t know how to control shutter speed, but this shot pushed me to learn more about movement in photography.' },
      { file: 'start/night.webp', w: 1500, h: 2000, color: '#2b2d2e', caption: 'I captured the lights, but I didn’t think about what story I was telling. It’s sharp and technically okay, but emotionally flat. I was still figuring out that photography isn’t just about what you see, but how you frame it and why.' },
      { file: 'start/sky.webp', w: 1500, h: 2000, color: '#475d71', caption: 'One of my early attempts at cityscape photography. I was focused more on fitting landmarks into the frame rather than thinking about subject clarity or purpose. It’s visually balanced, but lacks a focal point or intent.' },
      { file: 'start/soho.webp', w: 1500, h: 2000, color: '#808081', caption: 'One of my first photos ever, I just pointed my camera down the street without considering composition, lighting, or subject. It’s flat and cluttered, but it marks the start of learning how to observe urban space through a lens.' },
    ],
  },
  {
    id: 'nature',
    title: 'Nature’s Call',
    year: '2025',
    location: 'Toronto, ON',
    cover: 'nature/bike.webp',
    description:
      'In this series, I aimed to move beyond surface-level beauty and explore how natural environments can be used to test visual concepts like framing, symmetry, leading lines, and contrast.',
    photos: [
      { file: 'nature/bike.webp', w: 2000, h: 1333, color: '#2d2d26', caption: 'I planned this shot to focus on shape and symmetry. The bike is placed centrally to balance the scene, and the dark tunnel draws attention forward. The vines above the bridge were used as a soft organic contrast to the harder man-made lines. I wanted this image to feel quiet but directional.' },
      { file: 'nature/bikeman.webp', w: 2000, h: 1333, color: '#32322b', caption: 'This composition was built around narrative. The subject is placed in front of the overgrown bridge to create a sense of pause and reflection. I used color contrast between the green plants and the muted brown bridge to emphasize natural overgrowth in an urban setting. The framing was chosen to feel observational but also personal.' },
      { file: 'nature/bridge.webp', w: 1123, h: 2000, color: '#4a3f34', caption: 'I used central framing and leading lines to draw the viewer’s eye toward the figure in the distance. The layers of foliage create a natural tunnel, while the symmetry of the bridge adds structure. I planned this photo to feel quiet and balanced, using compositional geometry found in nature.' },
      { file: 'nature/nature.webp', w: 2000, h: 1502, color: '#333222', caption: 'I chose this scene to explore complexity within clutter. The small yellow flowers are carefully framed within a chaotic background of overlapping branches. My goal was to show how intentional focus and subtle color variation could bring clarity to what might otherwise be visual noise.' },
      { file: 'nature/path.webp', w: 1123, h: 2000, color: '#3a3019', caption: 'I composed this photo with the goal of using framing and color harmony to guide movement. The overhanging branches create a visual canopy, while the trail below adds subtle curvature. I chose this time of day to emphasize the red and green contrast on the ground and overhead, creating a natural gradient of warmth and depth.' },
      { file: 'nature/plant.webp', w: 2000, h: 1502, color: '#526036', caption: 'This shot was an exercise in simplicity. I chose to isolate the bloom using shallow depth of field, allowing the textures and tones to become the focus. The contrast between the creamy whites and the green background was intentional, highlighting subtle differences in light temperature and surface detail.' },
      { file: 'nature/redplant.webp', w: 2000, h: 1502, color: '#374923', caption: 'This image was an intentional test of foreground isolation. I used aperture to pull the pink flowers into sharp focus and allow the green to become a backdrop. The colors were selected for their complementary relationship, creating a gentle yet vivid tension. My goal was to use focus and color to create visual softness.' },
    ],
  },
  {
    id: 'ottawa',
    title: 'Ottawa Escapades',
    year: '2025',
    location: 'Ottawa, ON',
    cover: 'ottawa/bench.webp',
    description:
      'This series explores how urban spaces can be transformed into compelling compositions through framing, perspective, and visual rhythm.',
    photos: [
      { file: 'ottawa/bench.webp', w: 2000, h: 1123, color: '#484446', caption: 'I framed this bench to practice central focus within a repeating urban setting. The spiral armrest became the subject, while the linear elements of the sidewalk and buildings provided depth. I chose a low angle to create visual compression and emphasize symmetry.' },
      { file: 'ottawa/gbridge.webp', w: 2000, h: 1123, color: '#2f2621', caption: 'I used the bridge supports as natural dividers to create strong vertical framing on either side. The symmetry between the graffiti-covered walls helped bring balance to an otherwise chaotic texture. This image was designed to contrast structural geometry with urban expression.' },
      { file: 'ottawa/graffiti.webp', w: 2000, h: 1123, color: '#1c160f', caption: 'I wanted to isolate the artwork above to emphasize scale and distortion. By pointing the lens upward and centering the image, I turned a ceiling into a canvas. The scene was composed to feel immersive and surreal while still grounded in physical space.' },
      { file: 'ottawa/house.webp', w: 1123, h: 2000, color: '#5f5a60', caption: 'I photographed this building to experiment with form and modular rhythm. The curved and rectangular sections alternate, creating a visual pattern that I emphasized through straight-on framing. The red accent on the right side was left intentionally unbalanced to add subtle asymmetry.' },
      { file: 'ottawa/man.webp', w: 1123, h: 2000, color: '#babcc6', caption: 'This image was designed around contrast in posture and space. I placed the statue slightly off-center to maintain tension between the upright arms and the wide-open sky. The circular stone pattern beneath the figure was included to reinforce movement radiating from a still subject.' },
      { file: 'ottawa/road.webp', w: 2000, h: 1123, color: '#777a78', caption: 'I composed this with intention to contrast the sharp blue signage against the soft, natural background. The upward tilt was used to elevate the sign in the frame and make it feel symbolic. This was a test of how street elements could act as visual anchors within a larger environment.' },
      { file: 'ottawa/stop.webp', w: 2000, h: 1123, color: '#5c544e', caption: 'This shot was planned to explore visual transparency and gridlines. The glass shelter intersects with lines from the sidewalk, street, and curb, creating layered planes of depth. I used a slight angle to break symmetry and maintain a feeling of openness and direction.' },
    ],
  },
];

// media: images ({ file, w, h, label }) and videos ({ file, type: 'video', label })
export const designProjects = [
  {
    id: 'bayside-mansion',
    title: 'Bayside Mansion',
    year: '2024–2025',
    location: 'San Jose, CA',
    description:
      'The Bayside Mansion began in Grade 10 art class, when we were asked to create a meaningful art project. Harmonizing with the surrounding landscape, this retreat employs sustainable materials.',
    media: [
      { file: 'cpt/drawing.webp', w: 1291, h: 880, label: 'Final drawing' },
      { file: 'cpt/line.webp', w: 1299, h: 763, label: 'Line drawing' },
      { file: 'cpt/timelapse.mp4', type: 'video', label: 'Drawing timelapse' },
      { file: 'cpt/sketch.webp', w: 1302, h: 847, label: 'Sketch' },
      { file: 'cpt/floorplan1.webp', w: 1360, h: 1258, label: 'Floor plan 1' },
      { file: 'cpt/floorplan2.webp', w: 1809, h: 1640, label: 'Floor plan 2' },
      { file: 'cpt/floorplan3.webp', w: 1957, h: 1640, label: 'Floor plan 3' },
      { file: 'cpt/floorplan4.webp', w: 1605, h: 1104, label: 'Floor plan 4' },
      { file: 'cpt/concept.webp', w: 1769, h: 1328, label: 'Concept' },
      { file: 'cpt/aiart.webp', w: 1220, h: 832, label: 'AI concept art' },
    ],
  },
  {
    id: 'tiny-house',
    title: 'Tiny House',
    year: '2025',
    location: 'Toronto, ON',
    description:
      'While drawings and sketches are great for brainstorming and idea generation, ultimately bringing your ideas into 3D helps to visualize the real end-product. My goal was to learn SketchUp and become proficient in using 3D modelling softwares to improve my technical skills and help bring my ideas to life.',
    media: [{ file: 'sketchup/house.webp', w: 2090, h: 1070, label: 'SketchUp model' }],
  },
  {
    id: 'snowboard-launcher',
    title: 'Snowboard Launcher',
    year: '2024',
    location: 'North York, ON',
    description:
      'What began as a simple desire to practice snowboard tricks at home evolved into a full architectural exploration.',
    media: [
      { file: 'snowboard/properdrawing.webp', w: 2256, h: 1535, label: 'Final drawing' },
      { file: 'snowboard/initialplans.webp', w: 2400, h: 1270, label: 'Initial plans' },
      { file: 'snowboard/timelapse.mp4', type: 'video', label: 'Design timelapse' },
    ],
  },
  {
    id: 'road-reconstruction',
    title: 'Road Reconstruction',
    year: '2025',
    location: 'Toronto, ON',
    description: 'A renovation project that transformed a traditional suburban house into a contemporary living space.',
    media: [
      { file: 'road/changes.webp', w: 2360, h: 1640, label: 'After the changes' },
      { file: 'road/original.webp', w: 2360, h: 1640, label: 'Original' },
      { file: 'road/changes.mp4', type: 'video', label: 'After the changes (video)' },
      { file: 'road/original.mp4', type: 'video', label: 'Original (video)' },
    ],
  },
];
