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

   `npm test` must report 0 mismatches for both layouts. The full build needs a Mac; the test
   runs anywhere with Python 3 and npm. Both also run on every pull request.
3. Open a pull request that describes the change and how you checked it.

Please don't add layouts, icons or code copied from other projects.

Everyone taking part is expected to follow the [code of conduct](CODE_OF_CONDUCT.md).

By contributing, you agree that your contribution is released under the project's
[MIT licence](LICENSE).
