---
title: The reference hiding in a vector register
description: >-
  An intermittent access violation on Windows x64 that turned out to be the
  garbage collector freeing an object it simply couldn't see — because the
  only pointer to it was sitting in an XMM register.
pubDate: 2027-01-01
tags: [unity, il2cpp, garbage-collection, cpp, debugging]
draft: true
---

This quarter's most satisfying fix started as an access violation that a
studio hit on Windows x64 roughly one launch in three. No stable stack trace,
no obvious culprit in their code, and the crash moved around between runs.
That's usually a sign of memory corruption, so the real question was who was
freeing memory that someone else still used. The answer was the garbage
collector. Unity's scripting backends use a conservative collector (the Boehm
GC, bdwgc): to find live objects, it suspends every thread and scans its
stack and registers for anything that looks like a pointer. On Windows x64 it
only scanned the general-purpose registers. The Microsoft compiler is happy
to keep a small 16-byte struct, something like a `BigInteger` holding a
reference to its backing array, in an XMM vector register instead. If the GC
stopped the world at exactly that moment, the only reference to a live object
was invisible to it. The object got collected, and the next access crashed.
The fix was to make the collector also scan XMM0 through XMM15 of suspended
threads. On the studio's project that took the failure rate from 9 of 30
launches to zero. A stress test with no third-party code at all went from
crashing in every run to none. It shipped for both IL2CPP and Mono in Unity
6000.3.30f1, 6000.6.12f1 and 6000.7.0f1.

What I took away is that "the GC freed something it shouldn't have" is
almost never a random event. It means the collector's picture of the root
set is incomplete, and the question to ask is *where else can a pointer
live?* Registers are easy to forget, and vector registers even more so,
because we think of them as holding floats rather than references. Modern
compilers don't care what we think: if a value fits, it goes there. The other
humbling part was that upstream bdwgc had already fixed this. The work was
less about inventing a patch and more about proving that this specific commit
explained this specific crash, then carrying it back into every release
stream a customer could actually be on. As with last quarter's font engine
fix, getting it into the LTS the studio ships on mattered more to them than
the fix in trunk.
