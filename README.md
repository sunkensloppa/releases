# sunkensloppa releases

Builds of sunkensloppa, a co-op tower defence for six players, for macOS, Windows and Linux. The game checks this page for updates.

Each release holds an archive per system and `manifest.json`, which gives each archive's size and SHA-256. The manifest is signed with minisign (`manifest.json.minisig`); the game checks the signature with the public key built into it:

```
RWTm4pWf3YxxFuQF2xqmiAhnPa7i/sHDYjOHOU+RRn2yWzq953QYnbP1
```

To check by hand: `minisign -Vm manifest.json -P RWTm4pWf3YxxFuQF2xqmiAhnPa7i/sHDYjOHOU+RRn2yWzq953QYnbP1`, then `shasum -a 256` each archive against the manifest.

The builds are not signed by Apple or Microsoft, so each system warns once on the first start.
