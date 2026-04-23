# Chronos Timeline ⏳

Uma aplicação web interativa focada na criação e visualização avançada de linhas do tempo históricas, contendo eventos e pessoas. O uso deste software permite a construção de períodos de estudo detalhados, indo de antigas eras (a.C.) até a modernidade (d.C.).

## 🚀 Funcionalidades

- **Múltiplas Linhas do Tempo:** Crie e gerencie diferentes linhas do tempo temáticas (ex: "História Bíblica", "Antigo Egito", "Guerra Fria").
- **Visualização Dinâmica:** Um componente visual de régua vertical onde os eventos e as pessoas são dispostos em ordem cronológica.
- **Gestão de Eventos:** Adicione eventos com período (ano de início e fim), título, descrição, cor customizável e imagem de capa.
- **Gestão de Pessoas (Personagens):** Registre figuras históricas com ano de nascimento e morte, foto de perfil, cor e associá-los diretamente no tempo e espaço da régua histórica.
- **Interação Avançada (Drag & Resize):** Aumente, diminua e mova eventos e períodos diretamente arrastando na régua do tempo utilizando interface *Drag-and-Drop*.
- **Controles de Câmera:** Faça *Zoom In* e *Zoom Out* para detalhar pequenos períodos ou obter uma visão ampla sobre a história. Funciona com rolagem no desktop e pinça (*Pinch-to-zoom*) no mobile.
- **Off-line First (Armazenamento Local):** 100% dos dados gerados são salvos diretamente no navegador usando a tecnologia `localStorage`. O app não necessita de um backend ou banco de dados externo para funcionar.
- **Importação/Exportação:** Você nunca perde seus dados. Exporte suas linhas do tempo e itens num arquivo estruturado (JSON) que pode ser guardado, compartilhado e importado novamente.

## 🛠️ Tecnologias Utilizadas

Este é um projeto puramente *Client-Side* (*Vanilla Web*), desenhado para funcionar em qualquer servidor básico ou plataforma de hospedagem de código estático (como GitHub Pages).

- **HTML5 & CSS3** (Vanilla, Layout Responsivo, Modularizado)
- **JavaScript Moderno** (ES Modules, sem uso de frameworks como React/Angular, privilegiando performance bruta de manipulação do DOM e Canvas).

## 📁 Estrutura do Projeto

```text
/
├── index.html          # Ponto central da aplicação Single Page Application (SPA).
├── css/
│   ├── base.css        # Fundamentos do estilo e resets.
│   ├── components.css  # Componentes reutilizáveis de interface.
│   ├── timeline.css    # Controle rigoroso da engine visual da linha do tempo.
│   └── variables.css   # Variáveis globais do CSS (Design System).
└── js/
    ├── app.js                   # Roteador (Hash-based) da aplicação (SPA Engine).
    ├── pages/                   # Lógica de interface de cada tela.
    │   ├── event-form.js        # Editor/Criador de Eventos.
    │   ├── home.js              # Dashboard de gestão das timelines.
    │   ├── person-form.js       # Editor/Criador de Pessoas.
    │   ├── timeline-form.js     # Configuração mestre de Timelines.
    │   └── timeline-view.js     # Engine de renderização complexa de zoom, scroll e interatividade.
    └── services/
        ├── storage.js           # Camada de banco de dados no localStorage + lógica de Export/Import.
        └── utils.js             # Processamento de datas a.C/d.C, compressão de imagens local, e ícones SVG.
```

## 💻 Como Rodar o Projeto (Ambiente Local)

Como o projeto usa *JavaScript Modules (`<script type="module">`)*, não é possível apenas dar duplo clique no `index.html` (o navegador vai bloquear os imports por política de segurança - CORS). Você precisa servir a aplicação num pequeno servidor web.

**Requisito:** Python (ou Node.js, ou qualquer Live Server de sua escolha).

1. Clone o repositório ou baixe os arquivos da pasta do projeto.
2. Abra o terminal raiz do projeto (`Chronos Timeline/Programa`).
3. Para iniciar usando o Python (o mais fácil para computadores Mac/Linux nativos):

```bash
python3 -m http.server 8080
```
4. Acesse em seu navegador: `http://localhost:8080`

*(Alternativa para Node.js usando o `npx serve`:)*
```bash
npx serve
```

## 🌐 Como Fazer o Deploy no GitHub Pages (Hospedagem Gratuita)

Por não depender de um servidor *Back-end* e seu código ser totalmente estático, ele é perfeito para hospedar no **GitHub Pages** e compartilhar na web instantaneamente de graça. 

1. Inicialize o repositório Git localmente na raiz do seu projeto (adicione e comite seus arquivos) e suba (Push) o código para um repositório seu no **GitHub**.
2. Acesse a página do seu repositório remoto no Github, navegue na aba **Settings** (Configurações).
3. No painel de navegação esquerdo, clique em **Pages**.
4. Sob **Build and deployment > Source**, certifique-se de escolher `Deploy from a Branch`.
5. Embaixo disso, selecione a branch alvo (Geralmente `main` ou `master`), e selecione a pasta base como `/ (root)`.
6. Salve. Em poucos instantes o Github te dará o link público da sua aplicação funcionando perfeitamente sem erros de Rotas graças à arquitetura de Hash (`#`) que a aplicação usa em `app.js`.

**Atenção aos Seus Dados no GitHub Pages:** Devido à natureza do `localStorage`, tudo o que os visitantes criarem em seus dispositivos através do link hospedado no Github **ficarão armazenados no dispositivo daquela pessoa em si**, de forma privada e anônima. Para compartilhar as timelines para outros equipamentos ou não perdê-las se limparem o histórico/cache, os usuários devem usar a função nativa de "Exportar"(JSON) dentro da Timeline.
