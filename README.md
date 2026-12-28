# Minha biblioteca

Aplicativo web pessoal para catalogar livros pelo código de barras. Funciona em qualquer navegador, no celular ou no computador, e não depende do Claude.

- `docs/` é o site pronto: basta publicar esta pasta em uma hospedagem com HTTPS (a câmera exige).
- `docs/config.js` guarda a configuração da nuvem. Sem ela, os livros ficam só no aparelho.
- `firestore.rules` são as regras de acesso. Troque `SEU-EMAIL@gmail.com` pelo e-mail da sua conta Google e publique no Firebase antes de usar.
- `src/` e `public/` são o código-fonte. Para gerar de novo: `npm install` e `npm run build`. Altere a configuração em `public/config.js`, porque `docs/` é recriada.

Rodar no próprio computador: `python -m http.server 8000 --directory docs` e abrir http://localhost:8000.
