## Why

The sentence says that the ink is the owner's work. Whoever wants to know how it is
done should get there in one step.

## What Changes

- **Added:** the word "hier" / "This" in the sentence leads to the page's source on
  GitHub, in a new tab.

**User-visible outcome:** one underlined word.

### Non-Goals

- **No fourth row.** The three rows stay the ways to reach the person.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `page`: the sentence may carry one link.

## Impact

- **Code:** `src/components/SitePage.vue`, `src/content.ts`, both catalogues.
- **Risk — the repository has to be public.** While it is private, visitors get an
  error page. Nothing in the build notices that.
