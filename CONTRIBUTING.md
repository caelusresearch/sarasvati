# Contributing

Bharati and Sharada are made mainly for the pleasure of typing Indian scripts well. Suggestions
for improving them are very welcome.

## Suggesting a change

Open an issue, or write to [opensource@caelusresearch.io](mailto:opensource@caelusresearch.io), and describe:

- what you typed (the keys, in order) and what you expected to see;
- what you got instead, and on which system (macOS version, or Windows with Keyman's version);
- for a new character or key, why it is needed and where you would put it.

Key placement is decided by the author, to keep both layouts consistent; proposals with the
reasoning behind them are the most helpful.

## Changing the code

1. Edit `layouts/bharati.keylayout` (for example in Ukelele). Sharada is generated from it;
   Kannada-only differences live in `scripts/bharati_to_sharada.py`. Don't edit generated files.
2. Build and test:

   ```bash
   npm install
   npm run build
   npm test
   ```

   `npm test` must report 0 mismatches for both layouts.
3. Describe the change and how you checked it.

By contributing, you agree that your contribution is released under the project's
[MIT licence](LICENSE).
