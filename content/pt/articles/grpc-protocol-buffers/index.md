---
title: "Das RPC ao gRPC: o que acrescenta o gRPC?"
description: "Percorra a evolução das RPC até ao gRPC, compreenda os internos do Protocol Buffers e acompanhe uma chamada de um cliente Go através de HTTP/2."
date: "2026-12-06"
categories: ["Backend Engineering"]
tags: ["grpc", "rpc", "protocol-buffers", "distributed-systems", "go", "http2"]
summary: "Siga um percurso claro desde a história das RPC até ao gRPC moderno, à relação entre gRPC e Protocol Buffers, aos detalhes internos da codificação Protobuf, a um exemplo Go de cliente/servidor e aos compromissos que tornam gRPC útil actualmente."
coverAlt: "O percurso das RPC tradicionais ao gRPC, com um contrato de serviço, APIs geradas, codificação Protobuf e transporte HTTP/2."
---

## Uma breve história das RPC e dos contratos de serviços

Uma **Remote Procedure Call (RPC), ou chamada de procedimento remoto**, permite que um programa invoque uma operação noutro computador como se fosse uma função local. O sistema RPC trata da troca de pedidos e respostas através da rede, enquanto a aplicação usa uma interface do lado do cliente.

As RPC não têm uma única linhagem contínua. Ao longo de várias décadas, diferentes sistemas procuraram facilitar a programação da comunicação em rede, definir acordos sobre dados e operações e funcionar entre linguagens e organizações. Os principais marcos abaixo mostram como estas preocupações conduziram a frameworks modernas como gRPC; não representam uma lista de tecnologias que simplesmente se substituíram umas às outras.

### As primeiras RPC: fazer uma chamada de rede parecer uma operação

Antes das RPC, os programas trocavam mensagens através de transportes de rede e tinham de definir os seus próprios formatos de pedidos, codificação e tratamento de respostas. A abstracção RPC colocou uma interface de procedimentos entre o código da aplicação e esses detalhes: stubs de cliente e servidor gerados serializam argumentos, trocam mensagens e devolvem resultados. Um relato fundamental é o [artigo de Birrell e Nelson, publicado em 1984](https://www.microsoft.com/en-us/research/publication/implementing-remote-procedure-calls/), sobre a funcionalidade RPC desenvolvida no Xerox PARC. O artigo também deixa claro que falhas de rede, latência, autenticação e incerteza sobre a execução não desaparecem só porque a chamada parece local.

Na década de 1980, sistemas como Xerox Courier e RPC da Sun concretizaram o modelo com descrições de interfaces e representações de dados interoperáveis. O ONC RPC da Sun tornou-se amplamente utilizado com NFS e foi documentado na [RFC 1057](https://www.rfc-editor.org/rfc/rfc1057), em 1988; a especificação posterior é a [RFC 5531](https://www.rfc-editor.org/rfc/rfc5531). Em paralelo, o DCE RPC da Open Software Foundation combinou uma linguagem de definição de interfaces, stubs gerados, mecanismos de binding e segurança para aplicações distribuídas, como descrito na [especificação DCE RPC da Open Group](https://publications.opengroup.org/c706). Estes sistemas estabeleceram um padrão duradouro: definir um contrato, gerar proxies específicos para cada linguagem e deixar que um runtime trate do protocolo de pedido e resposta.

### A era dos objectos distribuídos

Durante a década de 1990, as RPC também surgiram através de middleware de objectos. A **CORBA**, normalizada pela Object Management Group a partir de 1991, usava uma Interface Definition Language e um Object Request Broker para permitir que componentes escritos em linguagens diferentes invocassem operações em objectos remotos. A **DCOM** da Microsoft estendeu o seu Component Object Model através de uma rede usando RPC, enquanto a **Java RMI** permitia invocar objectos remotos no ecossistema Java, como descrito no [guia RMI da Oracle](https://docs.oracle.com/javase/8/docs/technotes/guides/rmi/).

Estas abordagens iam além de uma chamada a uma função: identidade de objectos, referências, ciclo de vida e interoperabilidade do middleware faziam parte do modelo. Foram úteis em sistemas empresariais e de ambiente de trabalho, mas os objectos distribuídos podiam ocultar as fronteiras da rede por trás de APIs familiares. A [história da CORBA na OMG](https://www.omg.org/corba/history_of_corba.htm) e a [visão geral do protocolo DCOM da Microsoft](https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-dcom/86b9cf84-df2e-4f0b-ac22-1b957627e1ca) documentam dois ramos influentes.

### Serviços Web: XML-RPC, SOAP e WSDL

À medida que HTTP se tornou uma infraestrutura comum de integração, as APIs orientadas a procedimentos passaram a usar protocolos Web. O **XML-RPC**, especificado em 1998, codificava o nome de um método e parâmetros tipados num documento XML enviado através de HTTP POST. Tornou as chamadas entre plataformas acessíveis, à custa de payloads verbosos e do processamento de XML em runtime. A [especificação XML-RPC](https://xmlrpc.com/spec.md) apresenta um pedido e uma resposta representativos.

O **SOAP** surgiu como um protocolo de mensagens XML mais extensível. Suporta trocas RPC e orientadas a documentos, com envelopes, cabeçalhos e falhas; não se limita a HTTP. O **WSDL** complementava SOAP ao descrever mensagens, operações, bindings e endpoints de serviços, permitindo que as ferramentas gerassem proxies de cliente e estruturas de servidor. A [nota SOAP 1.1](https://www.w3.org/TR/2000/NOTE-SOAP-20000508/) e a [nota WSDL 1.1](https://www.w3.org/TR/2001/NOTE-wsdl-20010315.html) mostram esta abordagem de contratos e bindings. A família mais ampla WS-* acrescentou especificações para temas como segurança e entrega fiável de mensagens. Este ecossistema rico em ferramentas e standards serviu muitas integrações empresariais, mas também podia trazer uma complexidade considerável.

### REST: um contrato diferente para APIs Web

REST desenvolveu-se em paralelo com SOAP, não simplesmente depois deste. Definido por Roy Fielding como um estilo arquitectural, REST modela interacções em torno de recursos, representações e uma interface uniforme. Uma API HTTP típica pode expor `/users/42` e usar métodos como `GET` ou `DELETE`, em vez de definir um procedimento `GetUser`. JSON tornou-se uma representação comum, mas REST não exige JSON e uma API HTTP não é automaticamente RESTful. A [dissertação de Fielding](https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm) define as restrições por detrás de REST.

REST e RPC optimizam formas diferentes de expressar uma API: recursos e operações padronizadas num caso, acções identificadas pelo nome no outro. No mesmo período, **JSON-RPC** manteve o modelo de métodos identificados pelo nome, substituindo XML por JSON; a sua [especificação 1.0](https://jsonrpc.org/specification_v1) data de 2005 e permite diferentes transportes, incluindo HTTP. SOAP, REST e JSON-RPC são, portanto, opções sobrepostas, não uma única sequência de substituições.

### Frameworks multilinguagem e esquemas compactos

À medida que grandes serviços se espalharam por equipas e linguagens de programação, os frameworks combinaram linguagens de definição de interfaces com geração de código e serialização independente da linguagem. O **Apache Thrift**, desenvolvido no Facebook e disponibilizado como código aberto em 2007, é um exemplo: o seu IDL e compilador geram serviços e tipos de dados para várias linguagens. Os **Protocol Buffers** da Google começaram internamente em 2001 e a implementação proto2, reescrita, tornou-se código aberto em 2008. Protobuf é uma linguagem de esquemas e um formato de serialização, não um transporte RPC; pode ser usado sempre que seja necessário codificar mensagens estruturadas. Consulte o [histórico do projecto Apache Thrift](https://thrift.apache.org/about) e o [histórico do Protobuf](https://protobuf.dev/history/).

A Google também dependia de um sistema RPC interno chamado **Stubby** para ligar serviços. A experiência com Stubby e a crescente normalização de HTTP/2 influenciaram o desenho de um framework de código aberto para uso geral. Esta história liga os antigos sistemas RPC baseados em stubs ao gRPC, sem sugerir que gRPC é apenas um novo nome para ONC RPC ou SOAP.

### gRPC e o panorama RPC moderno

A Google disponibilizou o **gRPC como código aberto em 2015**. Combina um contrato de serviço e APIs de cliente/servidor geradas com um runtime RPC concebido em torno de HTTP/2. Os fluxos HTTP/2 permitem chamadas concorrentes numa ligação e suportam troca bidireccional de mensagens; gRPC acrescenta framing de mensagens, códigos de estado, prazos limite, metadados, cancelamento e padrões de streaming. Protobuf tornou-se o formato convencional de contrato e payload neste ecossistema, mas continua a poder ser usado de forma independente. O [anúncio do gRPC](https://opensource.googleblog.com/2015/02/introducing-grpc-new-open-source-http2.html), os [princípios de desenho do gRPC](https://grpc.io/blog/principles/) e a [especificação HTTP/2](https://www.rfc-editor.org/rfc/rfc9113) descrevem estas bases.

Actualmente, APIs REST/HTTP, serviços SOAP, JSON-RPC, Thrift e gRPC continuam todos em utilização. O acesso por browser, a interoperabilidade pública, a infraestrutura existente, as necessidades de streaming, a governação dos esquemas e as ferramentas operacionais pesam muitas vezes mais do que um benchmark na escolha entre eles. A história não é uma marcha em direcção a um protocolo universal; é uma série de compromissos entre contratos, formatos de dados, transportes e o nível de abstracção oferecido aos programadores.

Uma chamada como `user, err := client.GetUser(ctx, request)` parece uma invocação de método normal. Mas o método pode ser executado noutro processo, noutra máquina, através de uma rede que pode estar lenta ou indisponível. O cliente gerado, o serializador, o transporte e o runtime do servidor fazem a ligação entre essas duas partes.

Numa configuração gRPC comum, **Protocol Buffers definem as mensagens e o contrato do serviço**, enquanto **gRPC transporta chamadas e mensagens entre os dois lados**. As tecnologias foram concebidas para funcionar em conjunto, mas são distintas. Seguir um pedido por cada camada ajuda a perceber onde termina a responsabilidade de cada uma.

## O que é gRPC e qual a sua relação com Protocol Buffers?

gRPC é um framework de código aberto para invocar operações expostas por um serviço remoto. Gera APIs tipadas de cliente e servidor a partir de um contrato de serviço e trata da chamada de rede, incluindo o framing das mensagens, o transporte HTTP/2, estados, prazos limite, cancelamento e streaming. Protocol Buffers são normalmente usados para definir esse contrato e codificar as mensagens, mas são uma tecnologia distinta: Protobuf pode ser usado sem gRPC, e gRPC pode usar outros formatos de serialização.

Uma chamada remota exige acordo para além do nome de um método. O cliente e o servidor têm de concordar sobre a operação, a estrutura do pedido e da resposta e a representação desses valores na rede. Um ficheiro `.proto` pode definir tudo isto:

```protobuf
syntax = "proto3";

package users.v1;

option go_package = "example.com/myapp/gen/users/v1;usersv1";

message UserRequest {
  int64 id = 1;
}

message UserResponse {
  int64 id = 1;
  string name = 2;
  string email = 3;
}

service UserService {
  rpc GetUser(UserRequest) returns (UserResponse);
}
```

As declarações `message` descrevem dados. A declaração `service` descreve uma operação que um cliente gRPC pode invocar. O pacote dá ao serviço um nome qualificado, que passa a fazer parte do caminho da chamada RPC.

Um esquema é um contrato, não uma ligação activa a um servidor. Os geradores de código usam-no para produzir tipos de mensagens específicos de cada linguagem e, com o plugin gRPC, interfaces de cliente e servidor. A aplicação continua a ter de implementar o serviço, iniciar um servidor, ligar clientes e decidir como tratar falhas.

### O que gRPC acrescenta

gRPC define o modelo de chamadas remotas em torno de um contrato de serviço. Os seus plugins de compilação geram uma API de cliente e uma interface de servidor a partir da definição do serviço. A API de cliente serializa pedidos, envia uma chamada RPC e descodifica respostas; o runtime do servidor recebe a chamada, encaminha-a para a implementação e codifica o resultado.

Em Go, a geração usa habitualmente o compilador Protobuf (`protoc`) com o plugin de mensagens Go e o plugin gRPC para Go:

```bash
protoc \
  --go_out=. \
  --go_opt=paths=source_relative \
  --go-grpc_out=. \
  --go-grpc_opt=paths=source_relative \
  users.proto
```

O plugin de mensagens gera os tipos Protobuf. O plugin gRPC gera o cliente do serviço e o código do servidor. Ambos têm de estar instalados e disponíveis para `protoc`; num projecto real, o código gerado e as versões dos módulos devem ser geridos em conjunto.

gRPC também define o comportamento da chamada: prazos limite, cancelamento, códigos de estado, metadados, interceptors e streaming. Estas funcionalidades são distintas da codificação de mensagens do Protobuf.

## O que Protocol Buffers oferecem

Protocol Buffers, normalmente abreviados como **Protobuf**, combinam uma linguagem de esquemas com um formato binário de serialização. Os tipos gerados permitem ao código da aplicação trabalhar com campos, sem construir bytes manualmente. O formato binário usa números de campo e tipos de wire em vez de transmitir os nomes dos campos em cada mensagem.

Por exemplo, o pedido `UserRequest{id: 42}` contém um campo. O número desse campo é `1`, e `int64` usa o tipo de wire varint. A chave de um campo calcula-se assim:

```text
key = (field_number << 3) | wire_type
```

Para o campo `1` com o tipo de wire `0`, a chave é `08` em hexadecimal. O valor `42` é o varint de um byte `2A`, por isso o payload serializado é:

```text
08 2A
```

Um campo de texto usa o tipo de wire delimitado pelo comprimento. Se `UserResponse` tiver `id = 42` e `name = "Ada"`, os registos relevantes são:

```text
08 2A 12 03 41 64 61
```

`08 2A` representa o campo 1 com o valor 42. `12` é a chave do campo 2, `03` é o comprimento em bytes UTF-8 e `41 64 61` são os bytes de `Ada`. O descodificador usa o esquema para interpretar os números e os tipos dos campos; os bytes não contêm as palavras `id` ou `name`.

Em Go, a serialização pode ocorrer inteiramente em memória, sem gRPC nem ligação de rede:

```go
package main

import (
    usersv1 "example.com/myapp/gen/users/v1"
    "google.golang.org/protobuf/proto"
)

func roundTrip(user *usersv1.UserResponse) (*usersv1.UserResponse, error) {
    payload, err := proto.Marshal(user)
    if err != nil {
        return nil, err
    }

    decoded := &usersv1.UserResponse{}
    if err := proto.Unmarshal(payload, decoded); err != nil {
        return nil, err
    }

    return decoded, nil
}
```

Esta distinção é útil para lá da terminologia. Mensagens Protobuf podem ser guardadas em ficheiros ou bases de dados, ou enviadas através de um broker de mensagens ou de um transporte próprio. Por outro lado, gRPC pode usar codecs diferentes de Protobuf, embora Protobuf seja a opção convencional e se integre directamente no fluxo de geração de código.

### Os números dos campos fazem parte do contrato de wire

Um número de campo não é apenas a posição do campo no ficheiro de origem. Identifica-o na mensagem codificada e deve manter-se estável depois de os dados começarem a ser trocados. Os números mais baixos são ligeiramente mais baratos de codificar, pelo que é comum atribuir os números de 1 a 15 aos campos preenchidos com maior frequência.

Adicionar um campo costuma ser compatível com os leitores binários existentes: o código gerado mais antigo consegue ignorar campos que desconhece, e o código mais recente obtém um valor predefinido quando lê uma mensagem antiga sem esse campo. Isso não significa que qualquer alteração ao esquema seja segura. Alterar o número de um campo, reutilizar o número de um campo removido ou mudar o significado de um campo pode quebrar consumidores, mesmo que o ficheiro continue a compilar.

Quando um campo é removido, reserve o número antigo e, quando adequado, também o nome:

```protobuf
message UserResponse {
  int64 id = 1;

  reserved 2;
  reserved "name";

  string email = 3;
}
```

O número protege a descodificação binária. Reservar o nome também ajuda a evitar conflitos em formatos como Protobuf JSON. A evolução do esquema continua a exigir uma revisão dos leitores e escritores efectivamente usados numa implantação; compatibilidade de wire não garante compatibilidade do comportamento da aplicação.

## Uma chamada, várias camadas

O diagrama de sequência acompanha uma chamada unary `GetUser` desde o cliente gerado até à implementação do servidor e de volta.

```mermaid
sequenceDiagram
    participant A as Aplicação cliente
    participant C as Cliente gerado
    participant H as gRPC e HTTP/2
    participant S as Servidor gRPC
    participant I as Implementação do serviço
    A->>C: GetUser(request, context)
    C->>C: Codificar pedido com Protobuf
    C->>H: Enviar método, metadados e mensagem
    H->>S: Fluxo de pedido HTTP/2
    S->>S: Descodificar mensagem Protobuf
    S->>I: Invocar GetUser
    I-->>S: Resposta ou erro de estado
    S->>S: Codificar resposta com Protobuf
    S-->>H: Mensagem e estado final
    H-->>C: Fluxo de resposta HTTP/2
    C->>C: Descodificar resposta
    C-->>A: Resposta ou erro
```

Cada camada tem uma função diferente:

1. **O código do cliente gerado** expõe o método tipado e entrega o pedido ao runtime gRPC.
2. **Protobuf** serializa o objecto do pedido em bytes.
3. **O framing gRPC** delimita a mensagem. Cada mensagem começa com um byte para indicar compressão e quatro bytes com o comprimento da mensagem, em ordem big-endian. Para o payload não comprimido de dois bytes `08 2A`, os bytes com framing são `00 00 00 00 02 08 2A`.
4. **HTTP/2** transporta a chamada num fluxo. O método é representado no caminho, por exemplo `/users.v1.UserService/GetUser`; os cabeçalhos transportam informação da chamada e metadados, e os trailers da resposta transportam o estado gRPC final.
5. **O código gRPC do servidor** lê e descodifica o pedido, encaminha-o para a implementação de serviço registada e envia de volta o resultado codificado e o estado.

O prefixo de cinco bytes pertence ao framing gRPC, não à codificação Protobuf. Também não é obrigatório que uma mensagem gRPC corresponda a um frame DATA de HTTP/2: os limites dos frames HTTP/2 e das mensagens gRPC são independentes. Esta distinção é importante ao inspeccionar tráfego ou implementar um transporte.

Numa resposta normal, bem-sucedida, HTTP/2 transporta a mensagem de resposta e o estado gRPC `OK`. Um erro da aplicação, como um utilizador inexistente, é representado por um estado gRPC como `NOT_FOUND`, normalmente enviado nos trailers. O estado HTTP, por si só, não exprime o resultado completo de uma chamada gRPC.

## Um pequeno servidor e cliente Go

A interface de servidor gerada é implementada pelo código da aplicação. Este exemplo devolve um utilizador conhecido e assinala outros IDs com um estado gRPC:

```go
package main

import (
    "context"
    "log"
    "net"

    usersv1 "example.com/myapp/gen/users/v1"
    "google.golang.org/grpc"
    "google.golang.org/grpc/codes"
    "google.golang.org/grpc/status"
)

type userServer struct {
    usersv1.UnimplementedUserServiceServer
}

func (s *userServer) GetUser(
    ctx context.Context,
    request *usersv1.UserRequest,
) (*usersv1.UserResponse, error) {
    if request.GetId() != 42 {
        return nil, status.Error(codes.NotFound, "user not found")
    }

    return &usersv1.UserResponse{
        Id:    42,
        Name:  "Ada Lovelace",
        Email: "ada@example.com",
    }, nil
}

func main() {
    listener, err := net.Listen("tcp", ":50051")
    if err != nil {
        log.Fatal(err)
    }

    server := grpc.NewServer()
    usersv1.RegisterUserServiceServer(server, &userServer{})

    if err := server.Serve(listener); err != nil {
        log.Fatal(err)
    }
}
```

Um cliente cria um stub gerado e invoca o método com um contexto. Neste exemplo local, as credenciais de transporte inseguras evitam a configuração de certificados; não são adequadas para uma rede não confiável.

```go
package main

import (
    "context"
    "log"
    "time"

    usersv1 "example.com/myapp/gen/users/v1"
    "google.golang.org/grpc"
    "google.golang.org/grpc/credentials/insecure"
)

func main() {
    connection, err := grpc.NewClient(
        "localhost:50051",
        grpc.WithTransportCredentials(insecure.NewCredentials()),
    )
    if err != nil {
        log.Fatal(err)
    }
    defer connection.Close()

    client := usersv1.NewUserServiceClient(connection)
    ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
    defer cancel()

    response, err := client.GetUser(ctx, &usersv1.UserRequest{Id: 42})
    if err != nil {
        log.Fatal(err)
    }

    log.Println(response.GetName())
}
```

O código do cliente continua a parecer local, mas depende da rede e de um serviço remoto. Um prazo limite restringe o tempo que quem chama está disposto a esperar. O cancelamento pode indicar que quem chamou já não precisa do resultado, mas não anula o trabalho que o servidor já executou. Os handlers do serviço e as chamadas a sistemas a jusante têm de respeitar o contexto para que o cancelamento interrompa trabalho desnecessário.

Um timeout também não prova que uma operação não ocorreu. O cliente pode deixar de esperar depois de o servidor confirmar uma alteração, mas antes de a resposta chegar. Para operações com efeitos secundários, as tentativas repetidas exigem uma estratégia explícita de idempotência, em vez de se assumir que qualquer chamada falhada é segura para repetir.

## Porque é que gRPC continua a ser importante

As aplicações modernas dividem frequentemente o trabalho por serviços escritos em linguagens diferentes e mantidos por equipas distintas. gRPC oferece um contrato comum legível por máquinas, APIs geradas e suporte integrado tanto para chamadas de pedido/resposta como para streaming. Estas capacidades tornam-no útil na comunicação entre serviços, mas os compromissos, sobretudo o suporte em browsers, a inspecção de payloads binários e a adequação operacional, continuam a ser relevantes na escolha de uma abordagem para a API.

### Quatro formas de RPC

A definição do serviço especifica um de quatro padrões de comunicação. Os tipos de mensagem podem variar consoante a chamada, mas o mesmo runtime gRPC trata da troca.

| Padrão | O cliente envia | O servidor envia | Exemplo |
|---|---|---|---|
| Unary | Um pedido | Uma resposta | `GetUser` |
| Streaming do servidor | Um pedido | Um fluxo de respostas | Observar actualizações de um recurso |
| Streaming do cliente | Um fluxo de pedidos | Uma resposta | Enviar medições e obter um resumo |
| Streaming bidireccional | Um fluxo de pedidos | Um fluxo de respostas | Colaboração interactiva |

O streaming mantém uma única RPC aberta enquanto as mensagens circulam num sentido ou em ambos. No streaming bidireccional, os dois fluxos são independentes: cada lado pode ler e escrever pela sua própria ordem, preservando-se a ordem das mensagens em cada direcção. A aplicação continua a ter de definir a coordenação, o controlo de fluxo e o comportamento no fim do fluxo.

O streaming é útil quando o resultado surge naturalmente de forma incremental ou quando o cliente precisa de enviar várias mensagens relacionadas. Não substitui limites de recursos nem o desenho do controlo de fluxo. Fluxos de longa duração consomem recursos do servidor e da ligação, e voltar a ligar não retoma automaticamente o estado ao nível da aplicação.

### Escolher entre gRPC, REST e Protobuf

A escolha depende dos clientes e das restrições operacionais, não apenas de qual formato é mais rápido. Uma comparação geral:

| Aspecto | API HTTP com JSON | gRPC com Protobuf |
|---|---|---|
| Contrato | Muitas vezes descrito à parte ou através de um esquema de API | Definições de serviço e mensagens geram habitualmente ambos os lados |
| Payload | Baseado em texto e fácil de inspeccionar | Binário e normalmente requer o esquema para ser interpretado |
| Clientes no browser | Suportados directamente pelas APIs padrão do browser | Muitas vezes requer gRPC-Web ou um gateway |
| Streaming | Disponível através de padrões HTTP, mas varia com o desenho da API | Quatro padrões de streaming RPC fazem parte do modelo |
| Ergonomia habitual | URLs orientados a recursos e ferramentas HTTP conhecidas | Chamadas de métodos tipadas e clientes gerados |

A codificação binária Protobuf costuma ser compacta, mas isso, por si só, não demonstra uma melhoria de desempenho numa determinada carga de trabalho. A forma das mensagens, o tamanho do payload, o custo da serialização, a reutilização de ligações e a infraestrutura envolvente têm todos importância. Meça o sistema que será efectivamente executado.

As duas abordagens também podem coexistir. Um serviço pode usar gRPC entre serviços internos e expor uma API HTTP/JSON para clientes no browser ou de terceiros. Protobuf pode ser usado sem gRPC, e um sistema RPC pode usar outro formato de serialização. A decisão de desenho importante é escolher o contrato e o transporte adequados para cada fronteira.

## O que importa reter

Protobuf responde a **como descrever e codificar dados estruturados**. gRPC responde a **como um cliente invoca um serviço remoto e troca mensagens com ele**. Na combinação comum, um contrato `.proto` gera código tipado, Protobuf serializa cada mensagem, gRPC enquadra-a e gere a chamada, e HTTP/2 transporta-a entre os dois lados.

Essa cadeia torna o código da aplicação conveniente, mas não torna as chamadas de rede infalíveis. Prazos limite, cancelamento, tratamento de estados, evolução de esquemas, segurança do transporte e semântica de tentativas continuam a fazer parte do desenho do sistema.

## Leitura adicional

- [Implementing Remote Procedure Calls](https://www.microsoft.com/en-us/research/publication/implementing-remote-procedure-calls/) — relato fundamental de Birrell e Nelson sobre o desenho de RPC no Xerox PARC.
- [Especificação do protocolo ONC RPC (RFC 5531)](https://www.rfc-editor.org/rfc/rfc5531) — um protocolo RPC interoperável clássico, usado por sistemas como NFS.
- [SOAP 1.1](https://www.w3.org/TR/2000/NOTE-SOAP-20000508/) e [WSDL 1.1](https://www.w3.org/TR/2001/NOTE-wsdl-20010315.html) — especificações de mensagens XML e contratos de serviços da era dos serviços Web.
- [Dissertação de Fielding sobre REST](https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm) — as restrições arquitecturais por detrás de REST.
- [Conceitos fundamentais de gRPC](https://grpc.io/docs/what-is-grpc/core-concepts/) — definições de serviços, ciclo de vida das RPC, streaming, prazos limite e metadados.
- [Protocolo gRPC sobre HTTP/2](https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md) — framing de mensagens, cabeçalhos HTTP/2, trailers e representação de estados.
- [Codificação Protocol Buffers](https://protobuf.dev/programming-guides/encoding/) — chaves de campos, tipos de wire, varints e dados delimitados pelo comprimento.
- [Guia da linguagem Protocol Buffers para proto3](https://protobuf.dev/programming-guides/proto3/) — números de campos, actualizações de esquemas, campos reservados e geração de código.
