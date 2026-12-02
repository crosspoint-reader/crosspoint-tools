A pocket e-reader running CrossPoint can browse and download books straight from OPDS catalogs over Wi-Fi. CrossPoint is free, open source firmware for readers like the Xteink X4 and X4 Pro. It supports OPDS 1.x and, since CrossPoint 2.0, OPDS 2.0 catalogs. You can save up to eight servers, including your own Calibre library, and search, page through, and download books on the device.

## Add a catalog

1. Go to **Settings → Connectivity → OPDS Servers**.
2. Choose **Add Server**.
3. Fill in:
   - **Server Name**: optional, for example "Home Calibre".
   - **OPDS Server URL**: the catalog's root URL. For Calibre Content Server it usually ends in `/opds`, for example `http://192.168.1.20:8080/opds`.
   - **Username / Password**: only if the catalog needs a login.

You can also manage servers from a browser. In **File Transfer** mode, open `http://<reader-ip>/settings` and use the **OPDS Servers** card.

## Good to know

- Logins use HTTP Basic authentication. If your Calibre Content Server asks for a password, set its authentication to Basic, not Digest.
- Feeds behind an authentication proxy can send custom HTTP headers.
- If a feed fails to load, CrossPoint tells you why.
- SD card plugins can add more book catalogs and download sources without reflashing. See the [CrossPoint 2.0 release notes](/blog/release-2.0.0).

## Catalogs to try

- Your own Calibre library through Calibre's Content Server.
- Self-hosted servers that offer OPDS, such as Calibre-Web, Kavita or Komga.
- Public-domain catalogs such as Standard Ebooks and Project Gutenberg.

Full reference: [OPDS Servers in the user guide](/docs#365-opds-servers-multiple-libraries?doc=user_guide).
