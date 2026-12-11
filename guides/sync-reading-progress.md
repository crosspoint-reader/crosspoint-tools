CrossPoint, the free, open source firmware for pocket e-readers like the XTEINK X4, has KOReader progress sync built in. Sign in to the same sync account on your CrossPoint reader and on KOReader or another compatible app, and your place carries over between them. The default server, CrossPoint Sync, is free and speaks the standard KOReader sync protocol.

## Set up CrossPoint Sync (default)

On each CrossPoint reader:

1. Go to **Settings → Connectivity → CrossPoint Sync**.
2. Enter a **Username** and **Password**. Type the plain password; CrossPoint hashes it for you. Use the same details on every device.
3. Leave **Sync Server URL** empty. It then uses `https://sync.crosspointreader.com`.
4. Set **Server Type** to **CrossPoint**.
5. On your first device, run **Sign Up**. On every other device, run **Authenticate**.

You can also [create the account on the website](/kosync).

On the phone side, use the same server and account in any app that supports KOReader sync, such as KOReader on Android. You can also see your current books and reading stats in the [CrossPoint Sync app](https://sync.crosspointreader.com/), which also connects to services such as Hardcover, BookFusion and Audiobookshelf.

## Already use the KOReader sync server?

Keep it. Set **Sync Server URL** to `https://sync.koreader.rocks`, set **Server Type** to **KoSync**, and enter your existing KOReader credentials. Accounts are per server, so your `sync.koreader.rocks` login won't work on CrossPoint Sync until you sign up there too. Self-hosted `koreader/kosync` servers work the same way.

## Syncing while you read

- Press **Confirm** while reading to open the reader menu, then choose **Sync Progress**.
- Or set **Settings → Controls → Long-press Menu** to **CrossPoint Sync** and hold Confirm.
- **Smart sync**, the default, uploads when you're ahead and jumps to the remote position when another device is ahead.
- Use the same book file on every device. In KOReader, setting the document matching method to binary helps.

Turn on **Sync Clippings** to sync highlights too. It only works with a CrossPoint Sync server.

Full reference: [KOReader Sync Quick Setup in the user guide](/docs#367-koreader-sync-quick-setup?doc=user_guide).
