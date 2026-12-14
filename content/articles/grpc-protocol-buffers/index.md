---
title: "From RPC to gRPC: What Does gRPC Add?"
description: "Trace RPC from its early systems to gRPC, understand Protocol Buffers internals, and follow a generated Go client call across HTTP/2."
date: "2026-12-06"
categories: ["Backend Engineering"]
tags: ["grpc", "rpc", "protocol-buffers", "distributed-systems", "go", "http2"]
summary: "Follow a clear path from the history of RPC to modern gRPC, the relationship between gRPC and Protocol Buffers, Protobuf encoding internals, a working Go client/server example, and the trade-offs that make gRPC useful today."
coverAlt: "The path from traditional RPC to gRPC, showing a service contract, generated APIs, Protobuf encoding, and HTTP/2 transport."
---

## A short history of RPC and service contracts

A **Remote Procedure Call (RPC)** lets a program invoke an operation on another computer as if it were a local function. An RPC system handles the exchange of requests and responses over the network, while the application works through a client-side interface.

RPC has no single, uninterrupted lineage. Over several decades, different systems have tried to make network communication easier to program, agree on data and operations, and work across languages and organizations. The major milestones below show how those concerns led to modern frameworks such as gRPC; they are not a list of technologies that simply replaced one another.

### Early RPC: making a network call look like a procedure

Before RPC, programs exchanged messages over network transports and had to define their own request formats, encoding, and response handling. The RPC abstraction put a procedure interface between application code and those details: generated client and server stubs marshal arguments, exchange messages, and return results. A foundational account is Birrell and Nelson’s [1984 paper](https://www.microsoft.com/en-us/research/publication/implementing-remote-procedure-calls/) on the RPC facility developed at Xerox PARC. It also makes clear that network failures, latency, authentication, and uncertain execution semantics do not disappear just because the call looks local.

In the 1980s, systems such as Xerox Courier and Sun’s RPC made the model concrete with interface descriptions and interoperable data representations. Sun’s ONC RPC became widely used with NFS and was documented in [RFC 1057](https://www.rfc-editor.org/rfc/rfc1057) in 1988; its later specification is [RFC 5531](https://www.rfc-editor.org/rfc/rfc5531). In parallel, the Open Software Foundation’s DCE RPC combined an interface definition language, generated stubs, binding, and security for distributed applications, as described in [The Open Group’s DCE RPC specification](https://publications.opengroup.org/c706). These systems established a durable pattern: define a contract, generate language-specific proxies, and let a runtime handle the request/reply protocol.

### The distributed-object era

During the 1990s, RPC also appeared through object middleware. **CORBA**, standardized by the Object Management Group beginning in 1991, used an Interface Definition Language and an Object Request Broker to let software components written in different languages invoke operations on remote objects. Microsoft’s **DCOM** extended its Component Object Model across a network using RPC, while **Java RMI** offered remote-object invocation within the Java ecosystem, as described in [Oracle’s RMI guide](https://docs.oracle.com/javase/8/docs/technotes/guides/rmi/).

These approaches went beyond a function call: object identity, references, lifecycle, and middleware interoperability were part of the model. They were useful in enterprise and desktop systems, but distributed objects could hide network boundaries behind familiar object APIs. The [OMG’s CORBA history](https://www.omg.org/corba/history_of_corba.htm) and [Microsoft’s DCOM protocol overview](https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-dcom/86b9cf84-df2e-4f0b-ac22-1b957627e1ca) document two influential branches.

### Web services: XML-RPC, SOAP, and WSDL

As HTTP became common infrastructure for integration, procedure-oriented APIs moved onto web protocols. **XML-RPC**, specified in 1998, encoded a method name and typed parameters in an XML document sent in an HTTP POST. It made cross-platform calls accessible, at the cost of verbose payloads and runtime XML parsing. The [XML-RPC specification](https://xmlrpc.com/spec.md) provides a representative request and response.

**SOAP** followed as a more extensible XML messaging protocol. It supports both RPC-style and document-style exchanges, with envelopes, headers, and faults; it is not limited to HTTP. **WSDL** complemented SOAP by describing messages, operations, bindings, and service endpoints, so tools could generate client proxies and server scaffolding. The [SOAP 1.1 note](https://www.w3.org/TR/2000/NOTE-SOAP-20000508/) and [WSDL 1.1 note](https://www.w3.org/TR/2001/NOTE-wsdl-20010315.html) show this contract-and-binding approach. The broader WS-* family added specifications for concerns such as security and reliable messaging. This rich tooling and standards ecosystem suited many enterprise integrations, but it could also bring substantial complexity.

### REST: a different contract for web APIs

REST developed alongside SOAP, not simply after it. Defined by Roy Fielding as an architectural style, REST models interactions around resources, representations, and a uniform interface. A typical HTTP API might expose `/users/42` and use methods such as `GET` or `DELETE`, rather than define a `GetUser` procedure. JSON became a common representation, but REST does not require JSON, and an HTTP API is not automatically RESTful. [Fielding’s dissertation](https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm) defines the constraints behind REST.

REST and RPC optimize for different ways of expressing an API: resources and standard operations in one case, named actions in the other. In the same period, **JSON-RPC** retained the named-method model while replacing XML with JSON; its [1.0 specification](https://jsonrpc.org/specification_v1) dates to 2005 and allows different transports, including HTTP. SOAP, REST, and JSON-RPC therefore represent overlapping choices, not a single sequence of replacements.

### Cross-language frameworks and compact schemas

As large services spread across teams and programming languages, frameworks paired interface definition languages with code generation and language-neutral serialization. **Apache Thrift**, developed at Facebook and open-sourced in 2007, is one example: its IDL and compiler generate cross-language service and data types. Google’s **Protocol Buffers** began internally in 2001 and its rewritten proto2 implementation became open source in 2008. Protobuf is a schema and serialization format, not an RPC transport; it can be used wherever structured messages need to be encoded. See [Apache Thrift’s project history](https://thrift.apache.org/about) and [Protobuf’s history](https://protobuf.dev/history/).

Google also relied on an internal RPC system called **Stubby** to connect services. Its experience with Stubby, and the growing standardization of HTTP/2, informed the design of a general-purpose open-source framework. This history connects older stub-based RPC systems to gRPC without implying that gRPC is just a new name for ONC RPC or SOAP.

### gRPC and the modern RPC landscape

Google released **gRPC as open source in 2015**. It combines a service contract and generated client/server APIs with an RPC runtime designed around HTTP/2. HTTP/2 streams allow concurrent calls over a connection and support bidirectional message exchange; gRPC adds message framing, status codes, deadlines, metadata, cancellation, and streaming patterns. Protobuf became the conventional contract and payload format in this ecosystem, while remaining usable independently. The [gRPC announcement](https://opensource.googleblog.com/2015/02/introducing-grpc-new-open-source-http2.html), the [gRPC design principles](https://grpc.io/blog/principles/), and the [HTTP/2 specification](https://www.rfc-editor.org/rfc/rfc9113) describe these foundations.

Today, REST/HTTP APIs, SOAP services, JSON-RPC, Thrift, and gRPC all remain in use. Browser access, public interoperability, existing infrastructure, streaming needs, schema governance, and operational tooling often matter more than a benchmark in choosing among them. The history is not a march toward one universal protocol; it is a series of trade-offs around contracts, data formats, transports, and the level of abstraction offered to developers.

A call such as `user, err := client.GetUser(ctx, request)` looks like an ordinary method invocation. But the method may execute in another process, on another machine, across a network that can be slow or unavailable. The generated client, serializer, transport, and server runtime bridge that gap.

In a common gRPC setup, **Protocol Buffers define the messages and service contract**, while **gRPC carries calls and their messages between endpoints**. They are designed to work together, but they are separate technologies. Following one request through each layer makes the boundary clearer.

## What is gRPC, and how does it relate to Protocol Buffers?

gRPC is an open-source framework for calling operations exposed by a remote service. It generates typed client and server APIs from a service contract, then handles the network call, including message framing, HTTP/2 transport, status, deadlines, cancellation, and streaming. Protocol Buffers are commonly used to define that contract and encode its messages, but they are a separate technology: Protobuf can be used without gRPC, and gRPC can use other serialization formats.

A remote call needs agreement on more than a method name. The client and server must agree on the operation, the shape of its request and response, and how to represent those values on the wire. A `.proto` file can define all of these:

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

The `message` declarations describe data. The `service` declaration describes an operation that a gRPC client can invoke. The package gives the service a qualified name, which becomes part of its RPC path.

A schema is a contract, not a live connection to a server. Code generators use it to produce language-specific message types and, with the gRPC plugin, client and server interfaces. The application still has to implement the service, start a server, connect clients, and decide how to handle failures.

### What gRPC adds

gRPC defines the remote-call model around a service contract. Its compiler plugins generate a client API and server interface from the service definition. The client API serializes requests, sends an RPC, and decodes responses; the server runtime receives the call, dispatches it to the implementation, and encodes the result.

For Go, generation commonly uses the Protobuf compiler (`protoc`) with both the Go message plugin and the Go gRPC plugin:

```bash
protoc \
  --go_out=. \
  --go_opt=paths=source_relative \
  --go-grpc_out=. \
  --go-grpc_opt=paths=source_relative \
  users.proto
```

The message plugin generates Protobuf types. The gRPC plugin generates the service client and server code. Both plugins must be installed and available to `protoc`; generated code and module versions should be managed together in a real project.

gRPC also defines behavior around the call: deadlines, cancellation, status codes, metadata, interceptors, and streaming. These features are distinct from Protobuf's message encoding.

## What Protocol Buffers contribute

Protocol Buffers, usually called **Protobuf**, combine a schema language with a binary serialization format. Generated types let application code work with fields instead of assembling bytes by hand. The binary format uses field numbers and wire types rather than transmitting field names in each message.

For example, the request `UserRequest{id: 42}` contains one field. Its field number is `1`, and `int64` uses the varint wire type. A field key is computed as:

```text
key = (field_number << 3) | wire_type
```

For field `1` with wire type `0`, the key is `08` in hexadecimal. The value `42` is the one-byte varint `2A`, so the serialized payload is:

```text
08 2A
```

A string field uses the length-delimited wire type. If `UserResponse` has `id = 42` and `name = "Ada"`, the relevant records are:

```text
08 2A 12 03 41 64 61
```

`08 2A` represents field 1 with value 42. `12` is the key for field 2, `03` is the UTF-8 byte length, and `41 64 61` are the bytes for `Ada`. The decoder uses the schema to interpret field numbers and types; the bytes do not carry the words `id` or `name`.

In Go, serialization can happen entirely in memory, without gRPC or any network connection:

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

This distinction is useful beyond terminology. Protobuf messages can be stored in files or databases, or sent through a message broker or a custom transport. Conversely, gRPC can use codecs other than Protobuf, although Protobuf is the conventional choice and integrates directly with its code-generation workflow.

### Field numbers are part of the wire contract

A field number is not just its position in the source file. It identifies a field in the encoded message and should remain stable once data is exchanged. Lower numbers are slightly cheaper to encode, so frequently populated fields are often assigned numbers from 1 to 15.

Adding a new field is usually compatible with existing binary readers: older generated code can skip fields it does not know, and newer code sees a default value when it reads an older message without the field. That does not make every schema change safe. Changing a field number, reusing a removed number, or changing a field's meaning can break consumers even if the file still compiles.

When a field is removed, reserve its old number and, when appropriate, its name:

```protobuf
message UserResponse {
  int64 id = 1;

  reserved 2;
  reserved "name";

  string email = 3;
}
```

The number protects binary decoding. Reserving the name also helps avoid conflicts in formats such as Protobuf JSON. Schema evolution still needs review across the actual readers and writers in a deployment; wire compatibility does not guarantee that application behavior remains compatible.

## One call, several layers

The sequence diagram follows a unary `GetUser` call from the generated client to the server implementation and back.

```mermaid
sequenceDiagram
    participant A as Client application
    participant C as Generated client
    participant H as gRPC and HTTP/2
    participant S as gRPC server
    participant I as Service implementation
    A->>C: GetUser(request, context)
    C->>C: Encode request with Protobuf
    C->>H: Send method, metadata, and message
    H->>S: HTTP/2 request stream
    S->>S: Decode Protobuf message
    S->>I: Invoke GetUser
    I-->>S: Response or status error
    S->>S: Encode response with Protobuf
    S-->>H: Message and final status
    H-->>C: HTTP/2 response stream
    C->>C: Decode response
    C-->>A: Response or error
```

Each layer has a different job:

1. **Generated client code** exposes the typed method and passes the request to the gRPC runtime.
2. **Protobuf** serializes the request object into bytes.
3. **gRPC framing** places a message boundary around the payload. Each message begins with a one-byte compressed flag and a four-byte, big-endian message length. For the uncompressed two-byte payload `08 2A`, the framed bytes are `00 00 00 00 02 08 2A`.
4. **HTTP/2** carries the call on a stream. The method is represented in the path, such as `/users.v1.UserService/GetUser`; headers carry call information and metadata, and response trailers carry the final gRPC status.
5. **Server-side gRPC code** reads and decodes the request, dispatches it to the registered service implementation, then sends the encoded result and status back.

The five-byte prefix is gRPC message framing, not part of the Protobuf encoding. Nor does one gRPC message necessarily match one HTTP/2 DATA frame: HTTP/2 frame boundaries and gRPC message boundaries are independent. This distinction matters when inspecting traffic or implementing a transport.

For a normal successful response, HTTP/2 carries the response message and gRPC status `OK`. An application error such as a missing user is represented by a gRPC status such as `NOT_FOUND`, usually delivered in trailers. The HTTP status alone does not express the full outcome of a gRPC call.

## A small Go server and client

The generated server interface is implemented by application code. This example returns one known user and reports other IDs with a gRPC status:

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

A client creates a generated stub and calls the method with a context. In this local example, insecure transport credentials avoid setting up certificates; they are not appropriate for an untrusted network.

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

The client code still looks local, but it depends on the network and a remote service. A deadline limits how long the caller waits. Cancellation can signal that the caller no longer needs the result, but it does not roll back work the server has already performed. Service handlers and downstream calls must pay attention to the context for cancellation to stop unnecessary work.

A timeout also does not prove that an operation did not happen. A client can stop waiting after the server has committed a change but before the response reaches it. For operations with side effects, retries therefore require an explicit idempotency strategy rather than an assumption that every failed call is safe to repeat.

## Why gRPC matters today

Modern applications often split work across services written in different languages and maintained by different teams. gRPC provides a shared, machine-readable contract, generated APIs, and built-in support for request/response calls as well as streaming. Those capabilities make it useful for service-to-service communication, while its trade-offs, especially browser support, binary payload inspection, and operational fit, still matter when choosing an API approach.

### Four RPC shapes

The service definition specifies one of four communication patterns. The message types can be different per call, but the same gRPC runtime handles the exchange.

| Pattern | Client sends | Server sends | Example |
|---|---|---|---|
| Unary | One request | One response | `GetUser` |
| Server streaming | One request | A stream of responses | Watch a resource for updates |
| Client streaming | A stream of requests | One response | Upload readings and return a summary |
| Bidirectional streaming | A stream of requests | A stream of responses | Interactive collaboration |

Streaming keeps a single RPC open while messages move in one or both directions. In bidirectional streaming, the two streams are independent: either side can read and write in its own order, while message order within each direction is preserved. Applications must still define their own coordination, backpressure, and end-of-stream behavior.

Streaming is useful when a result is naturally incremental or when a client needs to send multiple related messages. It is not a substitute for resource limits or flow-control design. Long-lived streams consume connection and server resources, and reconnecting does not automatically resume application-level state.

### Choosing gRPC, REST, and Protobuf

The choice depends on clients and operating constraints, not simply on whether one format is faster. A rough comparison:

| Concern | HTTP API with JSON | gRPC with Protobuf |
|---|---|---|
| Contract | Often described separately or with an API schema | Service and message definitions commonly generate both sides |
| Payload | Text-based and easy to inspect | Binary and usually requires the schema to interpret |
| Browser clients | Directly supported by standard browser APIs | Often needs gRPC-Web or a gateway |
| Streaming | Available through HTTP patterns, but varies by API design | Four RPC streaming shapes are part of the model |
| Typical ergonomics | Resource-oriented URLs and familiar HTTP tooling | Typed method calls and generated clients |

Protobuf's binary encoding is often compact, but that alone does not establish a performance win for a particular workload. Message shape, payload size, serialization cost, connection reuse, and the surrounding infrastructure all matter. Measure the system that will actually run.

The two approaches can also coexist. A service might use gRPC between internal services and expose an HTTP/JSON API to browser or third-party clients. Protobuf can be used without gRPC, and an RPC system can use a different serialization format. The important design decision is which contract and transport best fit each boundary.

## What to keep in mind

Protobuf answers **how structured data is described and encoded**. gRPC answers **how a client invokes a remote service and exchanges messages with it**. In the common combination, a `.proto` contract generates typed code, Protobuf serializes each message, gRPC frames it and manages the call, and HTTP/2 carries it between endpoints.

That chain makes application code convenient, not network calls infallible. Deadlines, cancellation, status handling, schema evolution, transport security, and retry semantics remain part of the system design.

## Further reading

- [Implementing Remote Procedure Calls](https://www.microsoft.com/en-us/research/publication/implementing-remote-procedure-calls/) — Birrell and Nelson’s foundational account of RPC design at Xerox PARC.
- [ONC RPC protocol specification (RFC 5531)](https://www.rfc-editor.org/rfc/rfc5531) — a classic interoperable RPC protocol used by systems such as NFS.
- [SOAP 1.1](https://www.w3.org/TR/2000/NOTE-SOAP-20000508/) and [WSDL 1.1](https://www.w3.org/TR/2001/NOTE-wsdl-20010315.html) — XML messaging and service-contract specifications from the web-services era.
- [Fielding’s dissertation on REST](https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm) — the architectural constraints behind REST.
- [gRPC core concepts](https://grpc.io/docs/what-is-grpc/core-concepts/) — service definitions, RPC lifecycles, streaming, deadlines, and metadata.
- [gRPC over HTTP/2 protocol](https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md) — message framing, HTTP/2 headers, trailers, and status representation.
- [Protocol Buffers encoding](https://protobuf.dev/programming-guides/encoding/) — field keys, wire types, varints, and length-delimited data.
- [Protocol Buffers language guide for proto3](https://protobuf.dev/programming-guides/proto3/) — field numbers, schema updates, reserved fields, and code generation.
