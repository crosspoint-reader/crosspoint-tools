Yes, you can send books from Calibre to a small e-ink reader over Wi-Fi if it runs CrossPoint, the free, open source firmware for readers like the XTEINK X4, X3 and X4 Pro. Install the CrossPoint Reader plugin in Calibre, put the reader in **Calibre Wireless** mode, and use Calibre's normal **Send to device** command. You don't need a cable or SD card reader.

## 1. Install the CrossPoint plugin in Calibre

1. Download the latest `crosspoint_reader` plugin zip from [github.com/crosspoint-reader/calibre-plugins/releases](https://github.com/crosspoint-reader/calibre-plugins/releases).
2. In Calibre, open **Preferences → Plugins → Load plugin from file** and choose the zip.
3. Restart Calibre.

## 2. Point the plugin at your reader

1. In Calibre, open **Preferences → Plugins**, search for "crosspoint", and click **Customize plugin**.
2. Set **Host** to your reader's IP address. The reader shows it on screen in File Transfer mode.
3. Optional: set **Upload path** to a folder such as `/mybooks`. By default, books go in the root folder.
4. Restart Calibre.

## 3. Send books

1. On the reader, open **File Transfer → Calibre Wireless** and join your Wi-Fi network.
2. In Calibre, select one or more books, right-click, and choose **Send to device → Send to main memory**.

CrossPoint puts each book in a folder named after its author.

## Good to know

- You can't delete books from Calibre. Use the reader's web interface instead.
- You can also upload books without Calibre. In **File Transfer** mode, open the reader's address in any browser and drag books in, or mount it as a WebDAV drive.
- To browse your Calibre library from the reader instead, turn on Calibre's Content Server and add it as an OPDS catalog. See [Browse OPDS catalogs](/guides/opds-catalogs).
- Full reference: [Calibre Wireless Transfers in the user guide](/docs#351-calibre-wireless-transfers?doc=user_guide).

New to CrossPoint? [Install it from your browser](/install). It's free.
