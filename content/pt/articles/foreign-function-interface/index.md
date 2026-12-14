---
title: "Interfaces de Funções Estrangeiras: o que acontece na fronteira?"
description: "Acompanhe uma chamada de Python a uma biblioteca C e compreenda como uma FFI trata símbolos, tipos, convenções de chamada, memória e erros."
date: "2026-12-07"
categories: ["Programming Languages"]
tags: ["ffi", "abi", "c", "python", "rust", "memory-safety", "systems-programming"]
summary: "Uma FFI permite que código escrito numa linguagem invoque código escrito noutra, mas não elimina as fronteiras entre os seus runtimes. Acompanhe uma chamada ctypes até ao código nativo e veja porque são importantes a compatibilidade da ABI, a propriedade da memória e o tratamento explícito de erros."
coverAlt: "Um runtime Python atravessa uma fronteira FFI para invocar uma função C numa biblioteca partilhada carregada."
---

Um programa Python pode invocar uma função implementada em C sem iniciar outro processo. A função C é executada no mesmo processo, mas Python e C continuam a ter de concordar sobre a representação dos argumentos, dos valores devolvidos e das chamadas de funções. Uma **Foreign Function Interface (FFI), ou interface de funções estrangeiras**, define como o código atravessa essa fronteira.

Esta fronteira é útil para reutilizar bibliotecas nativas ou mover uma operação adequada e computacionalmente intensiva para código nativo. Também é um ponto onde erros podem contornar as protecções normalmente fornecidas pelo runtime de uma linguagem.

## Uma pequena função C chamada a partir de Python

Eis uma função C que soma dois números inteiros:

```c
int add(int a, int b) {
    return a + b;
}
```

No Linux, compile-a como uma biblioteca partilhada independente de posição:

```bash
gcc -fPIC -shared math.c -o libmath.so
```

O módulo `ctypes` do Python pode carregar essa biblioteca e descrever os tipos da função:

```python
import ctypes

library = ctypes.CDLL("./libmath.so")
add = library.add
add.argtypes = [ctypes.c_int, ctypes.c_int]
add.restype = ctypes.c_int

result = add(10, 20)
print(result)
```

O resultado é `30`. `ctypes` não infere a assinatura pelo nome do símbolo: é necessário definir `argtypes` e `restype`. Por omissão, assume que a função devolve um `int` de C. O comando e o nome da biblioteca são específicos do Linux; macOS e Windows usam outros formatos. O binário também tem de corresponder à arquitectura e ao sistema operativo do Python.

Uma FFI não exige carregar uma biblioteca partilhada: o código nativo também pode ser ligado durante a compilação ou acedido através de uma extensão. Em qualquer caso, é preciso um contrato que defina como valores e chamadas atravessam a fronteira entre runtimes.

## O que acontece durante a chamada

A chamada ao nível do código-fonte `add(10, 20)` oculta várias operações. Em CPython, `ctypes.CDLL` carrega uma biblioteca através do loader nativo da plataforma, e o acesso ao atributo `add` resolve um símbolo exportado. O objecto resultante é um invólucro que representa uma função nativa.

```mermaid
sequenceDiagram
    participant P as Código Python
    participant C as ctypes
    participant L as Loader dinâmico
    participant N as Função nativa
    P->>C: CDLL("./libmath.so")
    C->>L: Carregar biblioteca partilhada
    L-->>C: Handle da biblioteca
    P->>C: Resolver símbolo "add"
    C-->>P: Invólucro da função nativa
    P->>C: add(10, 20)
    C->>C: Converter argumentos e preparar chamada
    C->>N: Invocar segundo a ABI C da plataforma
    N-->>C: Devolver um int de C
    C-->>P: Converter o resultado para int Python
```

O invólucro converte os argumentos Python em valores compatíveis com os tipos C declarados e prepara a chamada segundo a **Application Binary Interface (ABI), ou interface binária de aplicação**, da plataforma. A ABI especifica detalhes como a colocação dos argumentos, a representação dos valores de retorno, o uso de registos, a disposição da stack e a convenção de chamada. O processador executa as instruções de máquina da função C e, depois, `ctypes` converte o valor nativo devolvido num valor Python.

A chamada é executada no mesmo processo e espaço de endereçamento. Em CPython, `CDLL` liberta o Global Interpreter Lock enquanto o código nativo corre e volta a adquiri-lo no retorno. Isto não torna a função nativa segura para utilização concorrente.

## O contrato é mais do que o nome de uma função

Um símbolo chamado `add` não é suficiente para garantir compatibilidade. Ambos os lados têm de concordar com a assinatura completa da função e com a ABI. Se C espera um ponteiro, mas o binding fornece um inteiro, ou se a função devolve um valor de 64 bits, mas o chamador o interpreta como um `int` de 32 bits, a chamada pode corromper dados ou provocar uma falha do processo.

Tipos com nomes semelhantes podem ter representações diferentes. O tamanho de `long` em C varia por plataforma; um `int` de Python, ao contrário, pode representar valores arbitrariamente grandes. `ctypes` converte para o tipo C declarado, por isso valide o intervalo se um valor truncado puder causar erros. Estruturas também exigem campos, alinhamento e padding compatíveis com os headers da biblioteca.

Uma **API** define nomes de funções, tipos, comportamento e erros ao nível do código-fonte. Uma **ABI** define como o código compilado representa e passa argumentos, devolve resultados e dispõe dados. O header orienta o compilador C; o binding Python tem de descrever a mesma assinatura binária.

As estruturas tornam a distinção visível. Suponhamos que uma biblioteca C expõe este tipo:

```c
typedef struct {
    int x;
    int y;
} Point;

void move_point(Point *point, int dx, int dy);
```

Uma declaração `ctypes` precisa de campos correspondentes e de um ponteiro na assinatura da função:

```python
class Point(ctypes.Structure):
    _fields_ = [("x", ctypes.c_int), ("y", ctypes.c_int)]

move_point = library.move_point
move_point.argtypes = [ctypes.POINTER(Point), ctypes.c_int, ctypes.c_int]
move_point.restype = None

point = Point(2, 3)
move_point(ctypes.byref(point), 4, -1)
```

C altera `point` através do ponteiro. A declaração só é válida se os tipos e a disposição coincidirem; packing específico do compilador, bit fields, unions e headers condicionais podem alterá-los. Para estruturas complexas, prefira bindings gerados ou ferramentas suportadas para analisar headers.

A mesma distinção importa para C++. A ABI nativa de C++ não é um contrato universal entre compiladores, e os nomes C++ podem ser alterados através de name mangling. As bibliotecas expõem muitas vezes uma API compatível com C, por vezes declarada com `extern "C"`, para que os chamadores possam usar a ABI C do alvo, que geralmente tem maior suporte entre linguagens do que os detalhes de C++ específicos do compilador.

Uma FFI corre normalmente dentro de um processo e usa uma ABI nativa. Uma RPC atravessa processos ou máquinas, codifica mensagens e trata falhas de transporte. A FFI evita serialização e latência de rede, mas um ponteiro inválido pode corromper o processo chamador; uma RPC acrescenta complexidade, mas costuma isolar falhas de memória.

Uma extensão CPython usa a Python C API para criar módulos e objectos nativos. `ctypes` invoca directamente uma ABI C existente. Ambos executam código nativo; extensões integram-se mais profundamente com o modelo de objectos Python.

## Propriedade e duração dos dados

É relativamente simples passar números através de uma fronteira FFI. Os ponteiros são diferentes. Um ponteiro comunica um endereço, mas não indica, por si só:

- quanta memória está acessível nesse endereço;
- quem é responsável pela alocação e por a libertar;
- durante quanto tempo a memória continua válida;
- se a função chamada pode alterar os dados;
- se várias threads podem aceder-lhes em simultâneo.

Por exemplo, esta função é inválida:

```c
int *get_value(void) {
    int value = 42;
    return &value;
}
```

`value` tem duração de armazenamento automática e deixa de existir quando `get_value` retorna. O ponteiro devolvido fica pendente; desreferenciá-lo tem comportamento indefinido em C. Uma FFI não prolonga a duração da variável nem torna o ponteiro seguro.

A API e o binding devem definir a propriedade. Memória alocada por uma biblioteca deve, em geral, ser libertada pela mesma biblioteca; outro allocator pode corromper o heap. Para strings e buffers, documente codificação, comprimento, mutabilidade e se os dados são copiados ou emprestados. O binding tem de manter os dados emprestados válidos enquanto o código nativo os utilizar.

Uma solução comum é esconder os detalhes de implementação por detrás de um handle opaco e emparelhar a criação com a destruição:

```c
#include <stddef.h>

struct decoder;

struct decoder *decoder_create(void);
int decoder_process(struct decoder *decoder,
                    const unsigned char *input,
                    size_t input_length);
void decoder_destroy(struct decoder *decoder);
```

O chamador não vê os campos internos; devolve o handle à biblioteca para cada operação e para o libertar. O binding tem de impedir o seu uso após a destruição e garantir uma única chamada a `decoder_destroy`. Uma API de nível superior pode gerir essa duração com um finalizador ou gestor de contexto.

Strings também exigem cuidado: `char *` costuma representar bytes terminados em NUL, enquanto `str` em Python é Unicode, pelo que o binding tem de escolher uma codificação. Numa API com comprimento explícito, bytes NUL fazem parte dos dados; uma string C termina no primeiro NUL. Se C guardar um ponteiro após retornar, o buffer tem de continuar válido ou a API deve copiar os dados.

## Erros, callbacks e threads

Uma biblioteca C também pode invocar um callback de Python ou Rust. A função e o estado associado têm de permanecer válidos enquanto C os puder usar; com `ctypes`, mantenha uma referência Python ao callback para evitar que o garbage collector o liberte. Callbacks assíncronos exigem um mecanismo de anulação e sincronização, e o encerramento tem de aguardar chamadas já iniciadas. Um callback numa thread criada por C pode ainda exigir tratamento específico do runtime.

C comunica erros por códigos de retorno, parâmetros de saída ou `errno`, não por excepções Python. O binding deve verificar o mecanismo documentado; `ctypes` disponibiliza, por exemplo, `errcheck` e `use_errno`. A assinatura tem de estar correcta também nos caminhos de erro.

Não deixe um panic Rust ou uma excepção C++ atravessar uma fronteira ABI sem suporte explícito de ambos os lados. Converta-os na fronteira em códigos de estado ou noutros erros documentados. Em Rust, chamadas estrangeiras são `unsafe`, pois o compilador não verifica a assinatura nem as precondições dos ponteiros; estruturas compatíveis com C precisam de `#[repr(C)]`. Invólucros seguros só o são se conseguirem garantir as suas condições para todas as entradas.

## Para que serve uma FFI?

Uma FFI permite reutilizar uma biblioteca C, aceder a APIs do sistema operativo ou manter um componente computacional em código nativo. O benefício depende da carga: conversões e chamadas podem custar mais do que uma operação pequena.

Prefira interfaces pequenas e explícitas, com funções compatíveis com C, propriedade documentada, comprimentos de buffers e handles opacos. Versione a API: alterações a assinaturas ou estruturas podem quebrar clientes já compilados. Teste disposições, erros e durações em cada plataforma suportada; prefira bindings mantidos quando oferecem uma integração mais segura.

Meça o desempenho real. Processar um buffer por chamada amortiza custos melhor do que atravessar a fronteira por elemento, mas evitar cópias com ponteiros aumenta as obrigações de duração e mutação. Código nativo também pode complicar a distribuição com binários e dependências específicos da plataforma.

Carregar uma biblioteca não confiável não cria um sandbox: o código pode usar os privilégios do processo, aceder à sua memória e terminá-lo. Controle os caminhos e trate as dependências como executáveis. Validações FFI detectam erros de contrato, não isolam código defeituoso ou malicioso.

Uma FFI permite a chamada; API e ABI definem o seu significado. Interoperabilidade segura exige respeitar esses contratos e gerir os dados que atravessam a fronteira.

## Leitura adicional

- [Documentação do Python: `ctypes`](https://docs.python.org/3/library/ctypes.html)
- [Linux man-pages: `dlopen(3)`](https://man7.org/linux/man-pages/man3/dlopen.3.html)
- [The Rustonomicon: Foreign Function Interface](https://doc.rust-lang.org/nomicon/ffi.html)
