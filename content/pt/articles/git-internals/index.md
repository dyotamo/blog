---
title: "Por dentro do Git: porque foi concebido assim"
description: "Conheça as origens e decisões de design do Git, do modelo de objectos e das branches aos diffs, packfiles e arquivos."
date: "2026-12-06"
categories: ["Software Engineering"]
tags: ["git", "version-control", "content-addressing", "packfiles", "branching"]
summary: "Os mecanismos internos do Git fazem mais sentido quando vistos à luz dos problemas que procurou resolver. Conheça o contexto histórico por detrás do modelo de objectos, referências, área de staging, diffs, packfiles e ferramentas de arquivo."
coverAlt: "O histórico do Git forma um grafo de commits que referenciam trees e blobs reutilizáveis, armazenados eficientemente em packfiles."
---

O design do Git torna-se mais fácil de compreender quando perguntamos não só *o que* armazena, mas também *por que* o faz dessa forma. A resposta curta começa em 2005, quando a comunidade do kernel Linux precisou de substituir o BitKeeper, o sistema de controlo de versões distribuído que utilizava. O acordo de utilização gratuita tinha terminado, e a dimensão do kernel tornava pouco adequada uma alternativa mais lenta ou dependente de coordenação central.

Linus Torvalds iniciou o Git para responder a essa necessidade prática: lidar rapidamente com um projecto grande, permitir trabalho distribuído, preservar o histórico com fiabilidade e tornar viáveis as branches e merges numa rede não linear de colaboradores. Estas pressões ajudam a explicar as escolhas centrais do Git: objectos imutáveis identificados pelo conteúdo, commits organizados num grafo, referências baratas para branches e um modelo lógico de snapshots separado das optimizações em disco. O design não foi um exercício abstracto de armazenamento elegante; foi moldado pelas exigências diárias do desenvolvimento do kernel. Consulte [Uma breve história do Git](https://git-scm.com/book/en/v2/Getting-Started-A-Short-History-of-Git).

## Primeiro, o que descreve um commit?

O Git tem quatro tipos principais de objectos:

- Um **blob** guarda o conteúdo de um ficheiro, mas não o nome nem o caminho.
- Uma **tree** regista nomes, modos de ficheiro e IDs de objectos para ficheiros e subdirectórios.
- Um **commit** aponta para uma tree raiz e guarda metadados, incluindo o ou os commits antecessores.
- Uma **tag anotada** é um objecto que pode apontar para outro objecto, normalmente um commit, com um nome e uma anotação.

Um projecto simplificado pode ser representado assim:

```text
commit
  └── tree raiz
      ├── "main.c" ──────> blob
      └── "config" ──────> tree filha
                            └── "settings.json" ──> blob
```

A tree de um commit descreve o estado completo do projecto naquele ponto do histórico. É um *snapshot lógico*, não uma cópia física independente de cada ficheiro. Se dois caminhos tiverem conteúdos idênticos, podem referenciar o mesmo blob. Quando um ficheiro muda, o Git cria um novo blob para o novo conteúdo e novas trees para os directórios afectados; os objectos que não mudaram continuam reutilizáveis.

Este modelo de snapshots facilita a compreensão do histórico: um commit diz «este é o estado do projecto», enquanto as ligações aos commits antecessores mostram a relação com o trabalho anterior. O Git não precisa de tratar uma sequência de edições como única definição de uma versão. Em contrapartida, tem de identificar, partilhar e posteriormente empacotar os objectos com eficiência, daí a importância dos IDs endereçados pelo conteúdo e dos packfiles.

## Endereços de conteúdo permitem verificar objectos

O Git calcula o ID de um objecto a partir do tipo, tamanho e conteúdo. Um blob solto tradicional é representado com um cabeçalho como `blob 12\0`, seguido dos bytes do conteúdo; o Git calcula o hash dessa representação e comprime-a para armazenamento. Por isso, o ID depende de mais do que o conteúdo visível do ficheiro. Consulte [`git hash-object`](https://git-scm.com/docs/git-hash-object).

Como o ID deriva do conteúdo, objectos idênticos têm o mesmo ID e uma alteração ao conteúdo produz outro ID. Isto permite reutilizar objectos e dá ao Git uma forma de verificar se os dados obtidos correspondem à identidade esperada. O formato tradicional dos repositórios usa SHA-1. O Git também suporta repositórios SHA-256; a transição entre formatos de hash envolve considerações de compatibilidade, porque os IDs aparecem por todo o grafo de objectos e nas ferramentas. O [plano de transição da função hash](https://git-scm.com/docs/hash-function-transition) descreve esse trabalho.

O hashing faz parte do modelo de integridade do Git, mas não significa que todos os riscos possíveis desapareçam. Os algoritmos envelhecem e a compatibilidade é importante: os repositórios e as ferramentas precisam de interpretar os IDs da mesma forma. A ideia duradoura é o endereçamento pelo conteúdo; a função hash específica é uma escolha de implementação que pode mudar.

## O índice e as referências tornam a colaboração prática

O Git separa três estados que podem parecer confusos:

- A **working tree** contém os ficheiros que estão a ser editados.
- O **índice**, ou área de staging, regista o que fará parte do próximo commit.
- `HEAD` identifica o commit actual ou, num estado detached, o commit seleccionado.

`git add` actualiza o índice; `git commit` cria uma tree a partir dele e um commit que aponta para essa tree. Este passo adicional permite seleccionar que partes do trabalho em curso pertencem a um determinado commit. É útil num projecto em que as alterações são revistas, combinadas ou enviadas de forma independente.

Uma branch é uma referência para um commit, não uma cópia do projecto. Criá-la normalmente significa criar um nome pequeno que aponta para o commit actual. Um novo commit faz avançar a referência dessa branch, enquanto o grafo de commits preserva a ascendência. Assim, é barato criar linhas de trabalho paralelas e compará-las ou integrá-las mais tarde, uma vantagem importante para um projecto distribuído com muitos colaboradores.

```mermaid
gitGraph
    commit id: "A"
    commit id: "B"
    branch feature
    checkout feature
    commit id: "C"
    checkout main
```

Aqui, `main` permanece em B enquanto `feature` avança para C. O grafo, e não um conjunto de directórios duplicados, regista a relação entre ambas. A [documentação de referências do Git](https://git-scm.com/book/en/v2/Git-Internals-Git-References) explica como os nomes das branches apontam para este grafo de objectos.

## Diffs mostram relações; patches transportam-nas

Um **diff** compara dois pontos: por exemplo, a working tree e o índice, o índice e `HEAD` ou dois commits.

```bash
git diff
git diff --cached
git diff HEAD~1 HEAD
```

O primeiro comando mostra alterações ainda não staged; o segundo mostra alterações staged relativamente a `HEAD`; o último compara dois commits. Os algoritmos de diff comparam sequências, muitas vezes linhas de texto, e usam heurísticas para tornar o resultado legível. Não precisam de compreender a linguagem de programação. Mais importante, um diff legível por humanos não é o registo canónico de um commit no Git. As trees e os blobs são os estados armazenados; um diff é uma forma de observar a relação entre eles. Consulte [`git diff`](https://git-scm.com/docs/git-diff).

Um **patch** é o resultado de um diff num formato que pode ser aplicado a uma versão base compatível:

```diff
-    return price * 1.10
+    return price * 1.15
```

`git diff HEAD~1 HEAD > price-change.patch` guarda um patch e `git apply price-change.patch` aplica-o sem criar automaticamente um commit. Para colaboração por email, `git format-patch` inclui informação do commit e `git am` pode aplicar a série de patches como commits. Um patch é útil para trocar alterações, mas não substitui o grafo de commits nem o histórico do repositório.

## Packfiles optimizam o armazenamento sem mudar o modelo

Inicialmente, o Git pode guardar os objectos individualmente como objectos soltos comprimidos em `.git/objects/`. Um histórico grande pode conter muitos objectos, pelo que manter cada um num ficheiro separado nem sempre é eficiente. O Git pode consolidá-los em **packfiles** no directório `.git/objects/pack/`; um índice `.idx` associado ajuda a localizar objectos rapidamente.

Os packfiles podem comprimir um objecto como delta relativamente a outro. Um delta contém instruções para copiar intervalos de bytes de um objecto base e inserir bytes novos. Não é necessariamente um diff de código-fonte: pretende reconstruir o objecto exacto, incluindo conteúdo binário. Quando lê o objecto, o Git reconstrói a representação canónica e verifica a identidade esperada pelo modelo de objectos.

Comandos como `git gc` e a manutenção em segundo plano podem voltar a empacotar objectos. A disposição exacta é um detalhe de implementação: um commit descreve o mesmo snapshot quer os seus objectos estejam soltos ou empacotados. Esta separação permite manter estável o modelo lógico e, ao mesmo tempo, melhorar a eficiência do armazenamento e da transferência. Consulte o [formato packfile](https://git-scm.com/docs/gitformat-pack).

## Por que TAR e gzip não são Git

A distinção entre histórico lógico e armazenamento físico também ajuda a separar o Git das ferramentas de arquivo:

- **TAR** reúne entradas do sistema de ficheiros, caminhos e metadados num só arquivo.
- **gzip** comprime um fluxo de bytes; por si só, não agrega uma árvore de directórios.
- **Git** regista o histórico do projecto como objectos e referências.

`tar -czf source.tar.gz source/` arquiva um directório e comprime o fluxo resultante. Não tem commits, branches ou grafo de objectos. Por outro lado, `git archive --format=tar HEAD > source.tar` exporta os ficheiros de um commit seleccionado, não o histórico completo do repositório. É útil para distribuir um snapshot de código sem a base de dados `.git`.

## O design numa só perspectiva

A história do Git — desde o início no exigente ambiente de desenvolvimento do kernel Linux até aos seus mecanismos actuais, explica por que mantém distintas várias responsabilidades. Os objectos descrevem conteúdo e snapshots; as referências dão nomes a pontos do histórico; o índice prepara um commit; os diffs comparam estados; os patches trocam alterações; e os packfiles optimizam o armazenamento. TAR e gzip tratam do empacotamento e da compressão fora do controlo de versões.

A distinção crucial está entre **o que significa uma versão** e **como os seus dados são armazenados**. O Git preserva um grafo verificável de estados completos do projecto, reutiliza conteúdo inalterado e pode mudar a forma de empacotamento físico sem alterar esse grafo. Estas escolhas tornaram possível um fluxo de trabalho rápido e distribuído e continuam a ser a base da forma como o Git gere o histórico.

## Leitura complementar

- [Uma breve história do Git](https://git-scm.com/book/en/v2/Getting-Started-A-Short-History-of-Git)
- [Git Internals: Git Objects](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects)
- [Git Internals: Git References](https://git-scm.com/book/en/v2/Git-Internals-Git-References)
- [Git Internals: Packfiles](https://git-scm.com/book/en/v2/Git-Internals-Packfiles)
- [Transição da função hash](https://git-scm.com/docs/hash-function-transition)
