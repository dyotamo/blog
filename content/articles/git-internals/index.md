---
title: "Under the Hood: Why Git Is Built This Way"
description: "Trace Git’s origins and design choices, from its object model and branches to diffs, packfiles, and the boundary between version control and archives."
date: "2026-12-06"
categories: ["Software Engineering"]
tags: ["git", "version-control", "content-addressing", "packfiles", "branching"]
summary: "Git’s internals make more sense when viewed through the problems it set out to solve. Follow the history behind its object model, references, staging area, diffs, packfiles, and archive tools."
coverAlt: "Git’s history forms a graph of commits that reference reusable trees and blobs, stored efficiently in packfiles."
---

Git’s design is easier to understand when we ask not only *what* it stores, but *why* it stores it that way. The short answer begins in 2005, when the Linux kernel community needed a replacement for BitKeeper, the distributed version-control system it had been using. Its free-use arrangement had ended, and the kernel’s scale made a slower or centrally coordinated workflow a poor fit.

Linus Torvalds began Git to meet that practical need: handle a large project quickly, support distributed work, preserve the project’s history reliably, and make branching and merging workable across a non-linear contributor network. Those pressures help explain Git’s core choices: immutable objects identified by content, commits that form a graph, cheap references for branches, and a logical snapshot model separated from on-disk optimization. The design was not an abstract exercise in elegant storage; it was shaped by the daily demands of kernel development. See [A Short History of Git](https://git-scm.com/book/en/v2/Getting-Started-A-Short-History-of-Git).

## First, understand what a commit describes

Git has four primary object types:

- A **blob** stores file content, but not a filename or path.
- A **tree** records names, file modes, and object IDs for files and subdirectories.
- A **commit** points to a root tree and records metadata, including its parent commit or commits.
- An **annotated tag** is an object that can point to another object, usually a commit, with a name and annotation.

A simplified project might be represented like this:

```text
commit
  └── root tree
      ├── "main.c" ──────> blob
      └── "config" ──────> subtree
                            └── "settings.json" ──> blob
```

A commit’s tree describes the complete project state at that point in history. This is a *logical snapshot*, not a separate physical copy of every file. If two paths have identical contents, they can reference the same blob. When one file changes, Git creates a new blob for its new contents and new trees for affected directories; unchanged objects remain reusable.

This snapshot model makes history easier to reason about: a commit says “this is the project state,” while its parent links say how that state relates to earlier work. Git does not need to treat a sequence of edits as the only definition of a version. The trade-off is that Git must efficiently identify, share, and later pack those objects, which is why content-addressed IDs and packfiles matter.

## Content addresses make objects verifiable

Git calculates an object ID from the object type, size, and content. A traditional loose blob is represented with a header such as `blob 12\0`, followed by its bytes; Git hashes that representation and compresses it for storage. The ID therefore depends on more than the visible contents of the file. See [`git hash-object`](https://git-scm.com/docs/git-hash-object).

Because an ID is derived from an object’s contents, identical objects have the same ID, and a content change produces a different one. This supports reuse and gives Git a way to verify that retrieved data matches its expected identity. The traditional repository format uses SHA-1. Git also supports SHA-256 repositories; moving between hash formats involves compatibility considerations because IDs appear throughout Git’s object graph and tools. The [hash-function transition design](https://git-scm.com/docs/hash-function-transition) describes that work.

Hashing is part of Git’s integrity model, not a claim that every possible threat disappears. Algorithms age, and compatibility matters: repositories and tools need to interpret IDs consistently. The enduring idea is content-addressing, while the particular hash function is a replaceable implementation choice.

## The index and references keep collaboration practical

Git separates three states that can otherwise seem confusing:

- The **working tree** contains the files being edited.
- The **index**, or staging area, records what the next commit will contain.
- `HEAD` identifies the current commit, or the checked-out commit when detached.

`git add` updates the index; `git commit` writes a tree from it and creates a commit pointing to that tree. This extra step allows a contributor to select which parts of ongoing work belong in a particular commit. That is useful in a project where changes are reviewed, combined, or sent independently.

A branch is a reference to a commit, not a copy of the project. Creating one usually creates a small name pointing at the current commit. A new commit advances that branch reference, while the commit graph preserves its ancestry. This makes parallel lines of work cheap to create and later compare or merge, an important fit for a distributed project with many contributors.

```mermaid
gitGraph
    commit id: "A"
    commit id: "B"
    branch feature
    checkout feature
    commit id: "C"
    checkout main
```

Here, `main` remains at B while `feature` advances to C. The graph, rather than a collection of duplicated directories, records their relationship. Git’s [references documentation](https://git-scm.com/book/en/v2/Git-Internals-Git-References) explains how branch names point into this object graph.

## Diffs explain relationships; patches carry them

A **diff** compares two endpoints: for example, the working tree and index, the index and `HEAD`, or two commits.

```bash
git diff
git diff --cached
git diff HEAD~1 HEAD
```

The first command shows unstaged changes; the second shows staged changes relative to `HEAD`; the last compares two commits. Diff algorithms compare sequences, often lines of text, and use heuristics to make the result readable. They do not need to understand the programming language. Most importantly, a human-readable diff is not Git’s canonical record of a commit. The trees and blobs are the stored states; a diff is one way to inspect their relationship. See [`git diff`](https://git-scm.com/docs/git-diff).

A **patch** is diff output in a format that can often be applied to a compatible base. Removed and added lines are commonly marked with `-` and `+`:

```diff
-    return price * 1.10
+    return price * 1.15
```

`git diff HEAD~1 HEAD > price-change.patch` writes a patch, and `git apply price-change.patch` applies it without automatically creating a commit. For email-based collaboration, `git format-patch` includes commit information and `git am` can apply the patch series as commits. A patch is useful for exchanging changes, but it is not a substitute for the commit graph or repository history.

## Packfiles optimize storage without changing the model

At first, Git can store objects individually as compressed loose objects under `.git/objects/`. A large history can contain many objects, so keeping each in a separate file is not always efficient. Git can consolidate them into **packfiles** in `.git/objects/pack/`; an accompanying `.idx` index helps locate objects quickly.

Packfiles can compress an object as a delta against another object. A delta contains instructions for copying byte ranges from a base object and inserting new bytes. This is not necessarily a source-code diff: it aims to reconstruct the exact object, including binary content. When Git reads it, it reconstructs the canonical object and verifies the identity expected by the object model.

Commands such as `git gc` and background maintenance may repack objects. The exact layout is an implementation detail: a commit still describes the same snapshot whether its objects are loose or packed. That separation lets Git keep the logical model stable while improving storage and transfer efficiency. See the [packfile format](https://git-scm.com/docs/gitformat-pack).

## Why TAR and gzip are not Git

The distinction between logical history and physical storage also helps separate Git from archive tools:

- **TAR** collects filesystem entries, paths, and metadata into one archive.
- **gzip** compresses a byte stream; it does not, by itself, bundle a directory tree.
- **Git** records project history as objects and references.

`tar -czf source.tar.gz source/` archives a directory and compresses the resulting stream. It has no built-in commits, branches, or object graph. Conversely, `git archive --format=tar HEAD > source.tar` exports the files from one selected commit, not the repository’s complete history. This is useful for distributing a source snapshot without its `.git` database.

## The design in one view

Git’s history, from its start in the Linux kernel’s demanding development environment to its current internals, explains why it keeps several responsibilities distinct. Objects describe content and snapshots; references name points in history; the index prepares a commit; diffs compare states; patches exchange changes; and packfiles optimize storage. TAR and gzip address packaging and compression outside version control.

The crucial distinction is between **what a version means** and **how its data is stored**. Git preserves a verifiable graph of complete project states, reuses unchanged content, and can change its physical packing without changing that graph. Those choices made a fast, distributed workflow possible, and they remain the foundation for how Git handles history today.

## Further reading

- [A Short History of Git](https://git-scm.com/book/en/v2/Getting-Started-A-Short-History-of-Git)
- [Git Internals: Git Objects](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects)
- [Git Internals: Git References](https://git-scm.com/book/en/v2/Git-Internals-Git-References)
- [Git Internals: Packfiles](https://git-scm.com/book/en/v2/Git-Internals-Packfiles)
- [Hash Function Transition](https://git-scm.com/docs/hash-function-transition)
