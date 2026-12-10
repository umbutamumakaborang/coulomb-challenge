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
    question:
      "Bola konduktor P bermuatan positif (+), bola Q bermuatan negatif (-), dan bola R bermuatan positif (+). Interaksi yang terjadi saat ketiganya didekatkan secara berpasangan adalah...",
    options: {
      A: "Bola P menarik bola Q, sedangkan bola P menolak bola R",
      B: "Bola P menolak bola Q, sedangkan bola P menarik bola R",
      C: "Ketiga bola saling tarik-menarik satu sama lain",
      D: "Bola Q menolak bola R karena jenis muatannya berlawanan"
    },
    correctAnswer: "A",
    explanation:
      "Muatan listrik tak sejenis saling tarik-menarik sehingga bola P (+) menarik bola Q (-). Sebaliknya, muatan sejenis saling tolak-menolak sehingga bola P (+) menolak bola R (+)."
  },
  {
    sessionNumber: 5,
    topic: "Tantangan Hukum Coulomb",
    question:
      "Pada pengendap elektrostatis di cerobong pabrik, partikel debu dibuat bermuatan negatif lalu dilewatkan di dekat pelat logam pengumpul. Agar debu menempel kuat pada pelat, maka pelat pengumpul harus...",
    options: {
      A: "Diberi muatan negatif besar agar menolak debu keluar dari cerobong",
      B: "Dibuat netral dan dipasang sejauh mungkin dari aliran asap",
      C: "Diberi muatan positif dan dipasang dekat aliran asap agar gaya tarik Coulomb maksimal",
      D: "Dilapisi isolator tebal supaya tidak terbentuk medan listrik di sekitar pelat"
    },
    correctAnswer: "C",
    explanation:
      "Pelat bermuatan positif akan menarik debu bermuatan negatif karena jenis muatannya berlawanan. Pemasangan pelat yang dekat dengan aliran asap memperkecil jarak r sehingga gaya tarik Coulomb bekerja jauh lebih kuat."
  }
];
