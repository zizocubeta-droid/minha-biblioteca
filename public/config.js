// Configuração da nuvem. Enquanto "firebase" for null, os livros ficam só neste aparelho.
// Os valores do Firebase não são senhas: quem protege os dados são as regras (firestore.rules).
window.BIBLIOTECA_CONFIG = {
  firebase: null,
  googleBooksKey: ""
};
