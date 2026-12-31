# Security

If you find a security problem in the keyboards, their packages or the build scripts, please
email [opensource@caelusresearch.io](mailto:opensource@caelusresearch.io) instead of opening a
public issue. Say which version and system you use, and how to reproduce the problem.

Fixes go into the latest release; older versions aren't updated.

## What the keyboards can do

- On macOS, each keyboard is a data file (`.keylayout`) with an icon. It contains no program code.
- On Windows, each keyboard is a set of rules run by [Keyman](https://keyman.com), which is a
  separate project. Please report problems in Keyman itself to Keyman.
- The keyboards don't record what you type or connect to the network.

Download the keyboards only from this repository's
[Releases](https://github.com/caelusresearch/sarasvati/releases). Each release has a
`SHA256SUMS.txt` to check the files against.
