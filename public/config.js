// Configuração da nuvem. Com "firebase: null", os livros ficam só no aparelho.
// Estes valores são públicos por natureza, não são senhas: quem protege os dados são as regras do Firestore.
window.BIBLIOTECA_CONFIG = {
  firebase: {
    apiKey: "AIzaSyD2hYn-EgPt6r19HcFqDTY-CJJQlwe_6D4",
    authDomain: "iolega-livros.firebaseapp.com",
    projectId: "iolega-livros",
    storageBucket: "iolega-livros.firebasestorage.app",
    messagingSenderId: "617385686674",
    appId: "1:617385686674:web:cb4d559ccbee58366d984b"
  },
  // Chave só para o Google Books e só a partir deste site.
  googleBooksKey: "AIzaSyD0dQCiMpQuqYOiZvzutanJ5ltbEfagIVk"
};
