/* ============================================================
   data.js — palettes, sticker library, fonts, frames, papers
   ============================================================ */
'use strict';

const CM = window.CM || (window.CM = {});

/* Panel is measured in "card units": 550 x 850 = 5.5in x 8.5in at 100 units/inch. */
CM.PANEL_W = 550;
CM.PANEL_H = 850;

CM.COLORS = [
  '#ff3b6b', '#ff7a3d', '#ffc93c', '#ffe95c', '#7ed957', '#22c07a',
  '#1fc8b0', '#3aa7ff', '#4b6bff', '#8b5cf6', '#c86bff', '#ff5fa2',
  '#ffb3c9', '#ffd9a3', '#fff6a3', '#c6f2b0', '#a8e6ff', '#d9c6ff',
  '#8b5e34', '#111111', '#6b7280', '#c9ccd4', '#ffffff'
];

CM.BRUSHES = [
  { id: 'marker',  label: 'Marker',  emoji: '🖊️' },
  { id: 'crayon',  label: 'Crayon',  emoji: '🖍️' },
  { id: 'rainbow', label: 'Rainbow', emoji: '🌈' },
  { id: 'glitter', label: 'Glitter', emoji: '✨' },
  { id: 'dots',    label: 'Dotty',   emoji: '⚪' }
];

CM.SIZES = [4, 9, 18, 34, 56];

CM.FONTS = [
  { id: 'luckiest', label: 'Party',    css: '"Luckiest Guy", cursive',  weight: 400 },
  { id: 'chewy',    label: 'Bubbly',   css: '"Chewy", cursive',         weight: 400 },
  { id: 'fredoka',  label: 'Round',    css: '"Fredoka", sans-serif',    weight: 600 },
  { id: 'baloo',    label: 'Chunky',   css: '"Baloo 2", cursive',       weight: 800 },
  { id: 'pacifico', label: 'Swirly',   css: '"Pacifico", cursive',      weight: 400 },
  { id: 'caveat',   label: 'Handwrite',css: '"Caveat", cursive',        weight: 700 },
  { id: 'patrick',  label: 'Neat',     css: '"Patrick Hand", cursive',  weight: 400 },
  { id: 'bungee',   label: 'Blocky',   css: '"Bungee", cursive',        weight: 400 }
];

CM.STICKERS = [
  { id: 'birthday', label: '🎂 Party', items: '🎂 🎉 🎈 🎁 🧁 🍰 🎊 🕯️ 🥳 🍭 🍬 🎀 🪅 🎪 🎠 🎡 🎢 🃏 🎯 🏆 🥇 👑 💎 🎫'.split(' ') },
  { id: 'animals',  label: '🐰 Animals', items: '🐶 🐱 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🦄 🐴 🐦 🐧 🦉 🦋 🐝 🐞 🐢 🐬 🐳 🦕 🦖 🐙 🦔 🐿️ 🦩 🦜 🐠 🐡 🦈 🐌'.split(' ') },
  { id: 'hearts',   label: '💖 Hearts', items: '❤️ 🧡 💛 💚 💙 💜 🤍 🖤 💖 💗 💓 💞 💕 💘 💝 ⭐ 🌟 ✨ 💫 🌈 ☀️ 🌙 ⚡ ☁️ ❄️ 🔥 💧 🎵 🎶'.split(' ') },
  { id: 'nature',   label: '🌸 Nature', items: '🌸 🌼 🌺 🌻 🌷 🌹 🪻 💐 🍀 🌱 🌳 🌴 🌵 🍄 🌊 🏝️ 🗻 🍎 🍓 🍉 🍊 🍋 🍇 🍑 🥝 🥕 🌽'.split(' ') },
  { id: 'faces',    label: '😀 Faces', items: '😀 😃 😄 😁 😆 😊 🙂 😍 🥰 😘 😜 🤪 😎 🤩 🥳 😇 🤗 🙃 😴 🤠 🤖 👽 👻 🎃 🧚 🧜 🦸 🧙'.split(' ') },
  { id: 'fun',      label: '🚀 Fun', items: '🎨 🖍️ ✏️ 📚 🎧 🎮 🏀 ⚽ 🏈 🎾 🛼 🛴 🚲 🚗 🚀 🛸 🚂 ⛵ 🏰 🏠 🧸 ⛄ 🍕 🍔 🍟 🍦 🍩 🍪 🥤 🧃'.split(' ') }
];

CM.SHAPES = [
  { id: 'heart',  label: 'Heart' },
  { id: 'star',   label: 'Star' },
  { id: 'circle', label: 'Circle' },
  { id: 'rect',   label: 'Box' },
  { id: 'bubble', label: 'Speech' },
  { id: 'banner', label: 'Banner' }
];

/* ---------- paper (backgrounds) ---------- */
CM.PAPERS = [
  { id: 'white',    label: 'Plain',    kind: 'solid', c1: '#ffffff' },
  { id: 'cream',    label: 'Cream',    kind: 'solid', c1: '#fff8e7' },
  { id: 'pinky',    label: 'Pink',     kind: 'solid', c1: '#ffe3ef' },
  { id: 'sky',      label: 'Sky',      kind: 'solid', c1: '#e3f2ff' },
  { id: 'mint',     label: 'Mint',     kind: 'solid', c1: '#e2fbef' },
  { id: 'lilac',    label: 'Lilac',    kind: 'solid', c1: '#efe6ff' },

  { id: 'sunset',   label: 'Sunset',   kind: 'grad', c1: '#ffd36e', c2: '#ff7ab8' },
  { id: 'ocean',    label: 'Ocean',    kind: 'grad', c1: '#8fe3ff', c2: '#4b6bff' },
  { id: 'candy',    label: 'Candy',    kind: 'grad', c1: '#ffd1ec', c2: '#c1b3ff' },
  { id: 'lime',     label: 'Lime',     kind: 'grad', c1: '#eaff9e', c2: '#2ec98a' },
  { id: 'peach',    label: 'Peach',    kind: 'grad', c1: '#ffe6c7', c2: '#ff9d8a' },
  { id: 'night',    label: 'Night',    kind: 'grad', c1: '#4b3f9e', c2: '#101235' },
  { id: 'rainbow',  label: 'Rainbow',  kind: 'rainbow' },

  { id: 'dots',     label: 'Dots',     kind: 'pat', pat: 'dots',     c1: '#fff5fb', c2: '#ff9fc7' },
  { id: 'stripes',  label: 'Stripes',  kind: 'pat', pat: 'stripes',  c1: '#fffdf0', c2: '#ffd76e' },
  { id: 'checks',   label: 'Checks',   kind: 'pat', pat: 'checks',   c1: '#ffffff', c2: '#bfe6ff' },
  { id: 'stars',    label: 'Stars',    kind: 'pat', pat: 'stars',    c1: '#1b1b3a', c2: '#ffe066' },
  { id: 'heartspat',label: 'Hearts',   kind: 'pat', pat: 'hearts',   c1: '#fff2f6', c2: '#ff7aa8' },
  { id: 'confetti', label: 'Confetti', kind: 'pat', pat: 'confetti', c1: '#ffffff', c2: '#8b5cf6' },
  { id: 'clouds',   label: 'Clouds',   kind: 'pat', pat: 'clouds',   c1: '#cfeeff', c2: '#ffffff' },
  { id: 'sprinkle', label: 'Sprinkles',kind: 'pat', pat: 'sprinkle', c1: '#fff0f7', c2: '#ff5fa2' }
];

/* ---------- frames (borders) ---------- */
CM.FRAMES = [
  { id: 'none',     label: 'None' },
  { id: 'line',     label: 'Line' },
  { id: 'double',   label: 'Double' },
  { id: 'dashed',   label: 'Dashed' },
  { id: 'rounded',  label: 'Rounded' },
  { id: 'dots',     label: 'Beads' },
  { id: 'hearts',   label: 'Hearts' },
  { id: 'stars',    label: 'Stars' },
  { id: 'flowers',  label: 'Flowers' },
  { id: 'zigzag',   label: 'Zigzag' },
  { id: 'scallop',  label: 'Scallop' },
  { id: 'confetti', label: 'Confetti' },
  { id: 'balloons', label: 'Balloons' },
  { id: 'tape',     label: 'Tape' }
];

/* w/h are inches for the landscape page (folded card); cssPortrait is the same
   paper turned upright; ptW/ptH are PDF points (1/72in) for the landscape page */
CM.PAPER_SIZES = {
  letter: { label: 'US Letter', w: 11,    h: 8.5,   css: '11in 8.5in',  cssPortrait: '8.5in 11in',  ptW: 792,    ptH: 612 },
  a4:     { label: 'A4',        w: 11.69, h: 8.27,  css: '297mm 210mm', cssPortrait: '210mm 297mm', ptW: 841.89, ptH: 595.28 }
};

CM.MAGIC_IDEAS = [
  'a fluffy cat wearing a party hat',
  'a rainbow unicorn eating cake',
  'a friendly dinosaur with balloons',
  'a cupcake with a smiley face',
  'a puppy in a bow tie',
  'a magical castle in the clouds',
  'a golden retriever puppy holding a present',
  'a bunny surrounded by flowers',
  'an astronaut riding a shooting star',
  'a mermaid with a birthday cake',
  'a panda blowing out candles',
  'a hot air balloon over rainbow hills'
];
