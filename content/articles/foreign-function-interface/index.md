---
title: "Foreign Function Interfaces: What Happens Across the Boundary?"
description: "Follow a Python call into a C shared library and learn how an FFI handles symbols, types, calling conventions, memory, and errors."
date: "2026-12-07"
categories: ["Programming Languages"]
tags: ["ffi", "abi", "c", "python", "rust", "memory-safety", "systems-programming"]
summary: "An FFI lets code in one language call code in another, but it does not erase the boundary between their runtimes. Follow a ctypes call into native code, then see why ABI compatibility, memory ownership, and explicit error handling matter."
coverAlt: "A Python runtime crosses an FFI boundary to call a C function in a loaded shared library."
---

A Python program can call a function implemented in C without starting another process. The C function runs in the same process, but Python and C still need to agree on how arguments, return values, and function calls are represented. A **Foreign Function Interface (FFI)** defines how code crosses that boundary.

That boundary is useful for reusing native libraries or moving a suitable, computationally intensive operation into native code. It is also a place where mistakes can bypass the protections normally provided by a language runtime.

## A small C function, called from Python

Here is a C function that adds two integers:

```c
int add(int a, int b) {
    return a + b;
}
```

On Linux, compile it as a position-independent shared library:

```bash
gcc -fPIC -shared math.c -o libmath.so
```

Python's `ctypes` module can load that library and describe the function's types:

```python
import ctypes

library = ctypes.CDLL("./libmath.so")
add = library.add
add.argtypes = [ctypes.c_int, ctypes.c_int]
add.restype = ctypes.c_int

result = add(10, 20)
print(result)
```

The result is `30`. Setting `argtypes` and `restype` is not decoration: `ctypes` cannot infer a native function's full signature from its symbol name. In particular, a foreign function defaults to returning a C `int`; if the actual return type is different, the declaration must be corrected. The shared-library name and build command above are Linux-specific; macOS and Windows use different library formats and loading conventions. The example also assumes the library was built for the same operating system and processor architecture as Python. A 64-bit process cannot load an arbitrary 32-bit library, and a Linux ELF shared object is not a Windows DLL.

Loading a shared library is one common way to make a foreign function available, but it is not the definition of an FFI. A program can also link native code when it is built, or reach it through a language's extension mechanism. In each case, some boundary contract still has to define how values and calls cross between the language runtime and native code.

## What happens during the call

The source-level call `add(10, 20)` hides several operations. In CPython, `ctypes.CDLL` loads a library through the platform's native loader, and the attribute lookup for `add` resolves an exported symbol. The resulting callable wraps a native function address.

```mermaid
sequenceDiagram
    participant P as Python code
    participant C as ctypes
    participant L as Dynamic loader
    participant N as Native function
    P->>C: CDLL("./libmath.so")
    C->>L: Load shared library
    L-->>C: Library handle
    P->>C: Resolve symbol "add"
    C-->>P: Native function wrapper
    P->>C: add(10, 20)
    C->>C: Convert arguments and prepare call
    C->>N: Call using the platform C ABI
    N-->>C: Return C int
    C-->>P: Convert result to Python int
```

The wrapper converts the Python arguments into values compatible with the declared C types, then arranges the call according to the platform's **Application Binary Interface (ABI)**. The ABI specifies details such as argument placement, return-value representation, register use, stack layout, and calling convention. The processor executes the C function's machine instructions, after which `ctypes` converts the native return value back into a Python value.

The call runs in the same process and address space. In CPython, `CDLL` releases the Global Interpreter Lock while native code runs, then reacquires it on return. This binding behavior does not make the native function itself thread-safe.

## The contract is more than a function name

A symbol named `add` is not enough to establish compatibility. Both sides need to agree on the complete function signature and ABI. If C expects a pointer but the binding supplies an integer, or if the function returns a 64-bit value but the caller interprets it as a 32-bit `int`, the call can produce corrupted data or crash the process.

Types with similar names are not necessarily represented alike. C's `long` varies by platform, while a Python `int` can represent arbitrarily large values. `ctypes` converts to the declared C type, so validate the range if narrowing would be incorrect. Structures also require matching field widths, alignment, and padding; use the library's headers rather than guessing from type names.

An **API** is the source-level contract: function names, types, behavior, and error conventions. An **ABI** is the compiled-code contract: how arguments and results are represented, how calls are made, and how symbols and data are laid out. A C header tells a C compiler how to call `add`; a Python binding must describe a compatible binary signature itself.

Structures make the distinction visible. Suppose a C library exposes this type:

```c
typedef struct {
    int x;
    int y;
} Point;

void move_point(Point *point, int dx, int dy);
```

A `ctypes` declaration needs matching fields and a pointer in the function signature:

```python
class Point(ctypes.Structure):
    _fields_ = [("x", ctypes.c_int), ("y", ctypes.c_int)]

move_point = library.move_point
move_point.argtypes = [ctypes.POINTER(Point), ctypes.c_int, ctypes.c_int]
move_point.restype = None

point = Point(2, 3)
move_point(ctypes.byref(point), 4, -1)
```

C changes `point` through the pointer. The declaration is valid only if field types and layout match; compiler-specific packing, bit fields, unions, or conditional headers can change that layout. Prefer generated bindings or supported header tools for complex structures.

The same distinction matters for C++. Its native ABI is not a universal cross-compiler contract, and C++ names may be mangled. Libraries often expose a C-compatible API, sometimes declared with `extern "C"`, so callers can use the target's C ABI, which generally has broader cross-language support than compiler-specific C++ details.

An FFI call ordinarily runs within one process, using a native ABI. An RPC crosses a process or machine boundary, encoding messages and handling transport failures. FFI avoids serialization and network latency, but a bad pointer can corrupt the caller's address space; RPC adds transport complexity but usually isolates memory faults between processes.

A CPython extension uses the Python C API to create Python-native modules and objects. `ctypes` instead calls an existing C ABI directly. Both execute native code, but extensions integrate more closely with Python's object model.

## Data ownership and lifetime

Numbers are relatively simple to pass across an FFI boundary. Pointers are not. A pointer communicates an address, but not by itself:

- how much memory is accessible there;
- who owns the allocation and must release it;
- how long the memory remains valid;
- whether the callee may modify it;
- whether calls from multiple threads may use it concurrently.

For example, this function is invalid:

```c
int *get_value(void) {
    int value = 42;
    return &value;
}
```

`value` has automatic storage duration and stops existing when `get_value` returns. The returned pointer is dangling; dereferencing it has undefined behavior in C. An FFI cannot extend the variable's lifetime or make that pointer safe.

Ownership rules should be explicit in the native API and its binding. If one library allocates memory, callers generally need a matching function from that same library to free it; using a different allocator can corrupt the heap. For strings and buffers, the interface should specify encoding, length, mutability, and whether data is copied or borrowed. A binding must keep borrowed memory alive for at least as long as native code can access it.

A common design is to keep implementation details behind an opaque handle and pair creation with destruction:

```c
#include <stddef.h>

struct decoder;

struct decoder *decoder_create(void);
int decoder_process(struct decoder *decoder,
                    const unsigned char *input,
                    size_t input_length);
void decoder_destroy(struct decoder *decoder);
```

The caller cannot inspect the decoder's internal fields. It can only pass the handle back to the library, which owns its representation and cleanup rules. The binding must still prevent use-after-destroy and ensure `decoder_destroy` is called exactly once. In a higher-level API, a wrapper can tie this handle's lifetime to an object finalizer or deterministic context manager.

Strings deserve particular care. A C `char *` often points to a NUL-terminated byte sequence, while a Python `str` is Unicode text. The binding must choose an encoding. If the native API accepts a separate length, embedded NUL bytes are part of the data and must not be mistaken for a terminator; a C-string API, by contrast, stops at the first NUL. If a C function retains a pointer after returning, passing a temporary buffer is not enough: the buffer must remain allocated and reachable for the entire retention period, or the API must copy the data.

## Errors, callbacks, and threads

The boundary also works in the other direction. A C library can call a callback implemented in Python, Rust, or another language. That requires a function pointer with the expected signature and calling convention, and the callback object and any associated state must remain valid for as long as native code might invoke it. In `ctypes`, this means keeping a Python reference to the callback object; otherwise garbage collection can reclaim the callback while C still holds its address. Threading rules matter too: a callback arriving on a native-created thread may need special handling in the language runtime.

A callback is more than a function pointer if it can be called asynchronously. The API needs a way to unregister it, and shutdown must ensure no callback is already in flight before the callback state is released. If the native library invokes callbacks concurrently, the binding must synchronize shared state. Holding Python's GIL during an ordinary `CDLL` call does not protect native data while the GIL is released, nor does it stop the library from creating its own threads.

Native functions do not automatically raise exceptions in the calling language. A C API may report failure through a return code, an output parameter, or `errno`. The binding has to interpret that convention and expose it appropriately. For `ctypes`, this can mean checking the return value, using `errcheck`, or enabling `use_errno` when the native API relies on `errno`. The declared signature must be correct even on failure paths: a wrong return type can misread an error code just as easily as a successful result.

Unwinding across a language boundary needs deliberate treatment as well. A Rust panic or C++ exception should not be allowed to cross an ABI boundary unless both sides and the selected ABI explicitly support that behavior. A library should normally catch its language's exception or panic at the boundary and convert it to a status code or another documented error representation.

An FFI call can also block, corrupt memory, or terminate the process. In Rust, foreign calls are declared with an ABI such as `extern "C"` and are treated as unsafe because the compiler cannot verify that the foreign declaration matches the library or that pointer preconditions are met. C-compatible Rust structures need `#[repr(C)]`; Rust's default structure layout is not a promise of C layout. A safe Rust wrapper can add checks and ownership rules, but only if it can uphold those guarantees for every exposed input.

## Why use an FFI?

An FFI can reuse an established C library, expose operating-system APIs, or keep a computational component in native code while the rest of an application uses another language. Whether this helps depends on the workload: call and conversion overhead can outweigh the work for a tiny operation.

Good boundaries are small and explicit: C-compatible functions, documented ownership, explicit buffer lengths, and opaque handles are easier to bind than a language's full object model. The API also needs versioning rules because changing a signature or structure layout can break already-compiled callers. Test layouts, errors, and lifetimes on every supported target. Prefer maintained bindings or extension mechanisms when they offer a better-supported interface.

Measure end-to-end performance. Processing a whole buffer per call can amortize overhead better than crossing the boundary once per element; avoiding copies with pointers, however, adds lifetime and mutation obligations. Native code can also complicate deployment through platform-specific binaries and library dependencies.

Loading a native library is not a sandbox. An untrusted library can execute with the process's privileges, read or change its memory, and terminate it. Control library paths and treat native dependencies as executable code. FFI checks can catch contract mistakes, but do not isolate buggy or malicious code.

An FFI makes a native call possible; the API and ABI define what it means. Safe interoperability depends on matching those contracts and managing the data that crosses them.

## Further reading

- [Python documentation: `ctypes`](https://docs.python.org/3/library/ctypes.html)
- [Linux man-pages: `dlopen(3)`](https://man7.org/linux/man-pages/man3/dlopen.3.html)
- [The Rustonomicon: Foreign Function Interface](https://doc.rust-lang.org/nomicon/ffi.html)
