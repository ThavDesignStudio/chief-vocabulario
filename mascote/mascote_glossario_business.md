# Mascote do Glossário Business

## Direção visual

Mascote 3D compacto, com cabeça arredondada em black glass, rosto
escuro, olhos brancos expressivos, corpo pequeno com terno preto, camisa
branca e gravata verde-esmeralda. Braços curtos e articulados. Estética
premium, minimalista e amigável; sem anel orbital. Manter proporções,
materiais, iluminação e paleta consistentes em todas as cenas.

## Acessórios modulares

-   Óculos: modo estudo / explicação.
-   Headset: modo foco.
-   Tela flutuante ou painel junto à mão: modo análise.
-   Balão de fala: dicas e pequenas mensagens.

## Animações necessárias

1.  **Aparição:** entra com fade e leve scale-up; estabiliza na lateral
    da interface.
2.  **Saudação:** levanta um braço e acena duas vezes, com expressão
    feliz.
3.  **Colocando óculos:** leva a mão ao rosto, encaixa os óculos e
    retorna à pose neutra.
4.  **Explicação:** aponta ou apresenta um pequeno painel ao lado do
    corpo.
5.  **Aguardando:** respiração sutil, pequeno movimento de cabeça e
    olhos.
6.  **Inatividade:** após alguns segundos sem interação, olha
    discretamente para o lado e assume expressão triste, sem exagero.
7.  **Confirmação (OK):** ao confirmar, sorri com os olhos, faz um aceno
    curto e inicia a saída.
8.  **Despedida:** fade-out combinado com scale-down, até desaparecer.

## Estados e gatilhos sugeridos

-   `enter` → aparição
-   `welcome` → saudação
-   `study` → colocar óculos
-   `explain` → painel de explicação
-   `idle` → aguardando
-   `inactive` → expressão triste
-   `confirmed` → aceno feliz
-   `exit` → desaparecer

## Como implementar no Claude / fluxo de desenvolvimento

Use este character sheet como referência visual principal. Peça ao
Claude para transformar cada estado em uma animação independente e
reutilizável, mantendo o mesmo modelo, rig, proporções e materiais. Para
o app, controle as transições por estado (por exemplo, uma máquina de
estados simples), evitando animações concorrentes; ao receber
`confirmed`, execute o aceno e depois `exit`. Se possível, mantenha o
personagem em um componente isolado e carregue as animações sob demanda.

## Regras de consistência

-   Não alterar formato da cabeça, tamanho dos olhos, terno ou
    proporções entre animações.
-   Expressões devem acontecer principalmente pelos olhos e pela
    inclinação da cabeça.
-   Movimentos curtos, suaves e com personalidade; evitar gestos
    exagerados.
-   O personagem deve funcionar bem em tamanho pequeno na lateral da
    tela.
