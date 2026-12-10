export const QUESTIONS = [
  {
    sessionNumber: 1,
    topic: "Mengenal Hukum Coulomb",
    question:
      "Pernyataan manakah yang paling tepat menjelaskan konsep dasar Hukum Coulomb?",
    options: {
      A: "Gaya listrik hanya muncul pada muatan yang bergerak cepat di dalam kawat penghantar.",
      B: "Besar gaya listrik antara dua muatan titik sebanding dengan hasil kali kedua muatan dan berbanding terbalik dengan kuadrat jaraknya.",
      C: "Besar gaya tarik atau tolak antara dua muatan hanya ditentukan oleh massa masing-masing partikel.",
      D: "Dua benda bermuatan listrik tidak saling mengerjakan gaya apabila berada di ruang hampa."
    },
    correctAnswer: "B",
    explanation:
      "Hukum Coulomb menyatakan bahwa besar gaya elektrostatis (F = k · |q1 · q2| / r²) berbanding lurus dengan hasil kali besar kedua muatan dan berbanding terbalik dengan kuadrat jarak pisahnya. Gaya ini tetap bekerja meskipun muatan berada di ruang hampa."
  },
  {
    sessionNumber: 2,
    topic: "Besar Muatan",
    question:
      "Dua muatan listrik terpisah pada jarak yang tetap. Jika besar salah satu muatan dijadikan 3 kali semula, bagaimana perubahan besar gaya Coulomb yang terjadi?",
    options: {
      A: "Tetap sama seperti semula",
      B: "Berkurang menjadi sepertiga kali semula",
      C: "Membesar menjadi 3 kali semula",
      D: "Membesar menjadi 9 kali semula"
    },
    correctAnswer: "C",
    explanation:
      "Pada jarak tetap, besar gaya Coulomb berbanding lurus dengan hasil kali kedua muatan (F sebanding dengan q1 · q2). Saat salah satu muatan diperbesar 3 kali lipat, gaya listriknya ikut membesar menjadi 3 kali semula."
  },
  {
    sessionNumber: 3,
    topic: "Jarak Muatan",
    question:
      "Dua partikel bermuatan mula-mula terpisah sejauh r dan saling mengerjakan gaya sebesar F. Jika jarak keduanya dijauhkan menjadi 2r tanpa mengubah besar muatan, besar gaya Coulomb menjadi...",
    options: {
      A: "4 kali gaya semula (4F)",
      B: "2 kali gaya semula (2F)",
      C: "Setengah gaya semula (1/2 F)",
      D: "Seperempat gaya semula (1/4 F)"
    },
    correctAnswer: "D",
    explanation:
      "Gaya Coulomb berbanding terbalik dengan kuadrat jarak pisah kedua muatan (F sebanding dengan 1/r²). Ketika jarak dijadikan 2 kali semula, besar gaya turun menjadi 1/(2²) atau 1/4 kali gaya awal."
  },
  {
    sessionNumber: 4,
    topic: "Gaya Tarik dan Tolak",
    question: "Dua muatan listrik yang berbeda jenis akan mengalami gaya ....",
    options: {
      A: "Tolak-menolak",
      B: "Tarik-menarik",
      C: "Gravitasi",
      D: "Gesekan"
    },
    correctAnswer: "B",
    explanation:
      "Muatan listrik yang berbeda jenis (positif dan negatif) akan saling tarik-menarik sesuai hukum interaksi muatan listrik."
  },
  {
    sessionNumber: 5,
    topic: "Tantangan Hukum Coulomb",
    question: "Besaran yang memengaruhi besar gaya Coulomb adalah ....",
    options: {
      A: "Massa dan waktu",
      B: "Suhu dan tekanan",
      C: "Besar muatan dan jarak",
      D: "Volume dan massa"
    },
    correctAnswer: "C",
    explanation:
      "Besar gaya Coulomb berbanding lurus dengan perkalian besar kedua muatan dan berbanding terbalik dengan kuadrat jarak di antara keduanya."
  }
];
