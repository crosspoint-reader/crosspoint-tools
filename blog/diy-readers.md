---
title: Build your own CrossPoint Reader
summary: CrossPoint 2.1 adds support for two DIY e-readers, and they couldn't be more different.
author: Uri Tauber
github: Uri-Tauber
date: 2026-12-09T16:58:11+03:00
---

CrossPoint 2.1 adds support for two DIY e-readers, and they couldn't be more different.

![Image1](./assets/diy-readers/onepage-and-waveshare.jpg)

## OnePage Reader

Can one person build an e-reader with the finish of a commercial product? With OnePage, yes.

This isn't the first project by MoveCall, a maker from China. MoveCall built OnePage because nothing on the market matched what he wanted: as thin as possible, long battery life, and USB-C. Its appearance is very reminiscent of the original X4: seven physical buttons, no touchscreen, and no frontlight.

To improve battery life, MoveCall chose the new ESP32-C61 chip. The vast majority of devices supported by CrossPoint use the ESP32-S3, one of the most popular microcontrollers around, while the original X4 and the X3 run on the much weaker ESP32-C3. The C61 lands in between. It keeps the C3's single 160 MHz core, so power draw stays low, but it can support up to 8 MB of PSRAM like the S3. That extra memory gives the processor room for performance optimizations that would crash a C3.

MoveCall clearly put elegance at the top of the priority list, and he absolutely nailed it. Just look at how it compares to the Boox Picco. I would never have guessed this was a DIY device.

![Image2](./assets/diy-readers/onepage-and-picco.jpg)

That said, it does sacrifice repairability, which I'd expect to be a big advantage of a DIY device. The front and back panels are glued to the aluminum frame, so taking it apart will probably be hard, especially if you want to keep the panels intact.

The battery connects to the mainboard via a JST connector, which is a big plus. On the other hand, the 255464 battery is custom-ordered to keep the overall thickness down to just 5 mm, so a replacement may be hard to find online.
The mainboard follows the same thin-and-compact approach: The components are too small for you to realistically hope to replace them yourself if something ever goes wrong (though the chances of that happening are probably very low, so there's not much to worry about).

Alongside all that elegance, you can tell that OnePage was designed and built by a one-person team. There are a few quirks you wouldn't expect from a commercial product. The two middle front buttons give less tactile feedback, because the USB-C connector sits right under them.
The front panel is glossy rather than matte, which is a real drawback on an e-reader. I cut an X4 matte screen protector to fit mine. It doesn't look professional, but it works fine for me.
The biggest downside, however, is the E-Ink panel MoveCall chose. It has the worst contrast I've seen on any e-reader. That doesn't mean it's unusable, but put it next to an X4 Classic and you'll immediately notice how much better the contrast is on the latter.

Still, these are just my impressions of the particular unit I received from MoveCall. And that's the nice thing about open hardware: anyone can build the version that's perfect for them. You can use a matte front panel, choose a better display, add a touchscreen or even a frontlight. The possibilities are endless. This stands in sharp contrast to closed devices from companies like Xteink, which keep their hardware proprietary.

In fact, there are already AliExpress stores selling OnePage readers. **None of these stores are affiliated with MoveCall or the CrossPoint team**, but if you're feeling adventurous, take a look [here](https://s.click.aliexpress.com/e/_c3MARWvP) or [here](https://s.click.aliexpress.com/e/_c3wxWBwd) for example. [This store](https://aliexpress.com/item/1005012686582396.html) offers the e-ink display and the aluminum frame, and [this one](https://s.click.aliexpress.com/e/_c2woz7LP) offers all the individual components — the PCB, frame, and front and back panels. That's a convenient option if you'd like to build your very own OnePage.

You can find more information about OnePage on MoveCall's [website](https://movecall.github.io/onepage-reader-web/), [GitHub repository](https://github.com/MoveCall/onepage-reader), and [OSHWHub project page](https://oshwhub.com/movecall/project_ucjwpay).

## Waveshare 3.97 Dev Board

From the elegant OnePage, we're making a sharp turn to the other end of the spectrum. Here, the question is entirely different: what's the cheapest possible way to build an e-reader?

![Image4](./assets/diy-readers/ws397.jpg)

The answer is less than $35, assuming you have access to a 3D printer.

The Waveshare 3.97 dev board gives you a PCB with ESP32-S3 chip, a crisp and clean 3.97-inch display, and a 1500 mAh battery. The official Waveshare store sells it for $36 plus $8 shipping (at least where I live; it might be cheaper where you live). You can find it [on their official website](https://www.waveshare.com/esp32-s3-epaper-3.97.htm?sku=33552). On AliExpress, coupons and coins can bring it down to $33 with free shipping. I recommend [SpotPear store](https://s.click.aliexpress.com/e/_c4eNQ4gZ). Make sure to choose **3.97-With Battery**.

An exposed PCB with a dangling battery isn't something you want to carry around, so you need a case. I used [Followup Remix by tisanina](https://makerworld.com/en/models/3519244-crosspoint-reader-case-folloup-remix). You can also try [the original Followup by alxvtoronto](https://makerworld.com/it/models/3180226-folloup), or [this one](https://makerworld.com/en/models/3491420-quran-handheld-e-paper-reader-case-esp32-s3-3-97).

Here too, we get a device without a touchscreen or frontlight. On the left side, there's a rotary control that serves as three buttons: up, down, and select. On the right are the power and reset buttons, and a short press of the power button acts as Back. That's exactly enough for navigating CrossPoint.
I really like the rotary control. It's incredibly convenient to flip through pages using just my thumb. I hope more devices adopt this design in the future.

The 1500 mAh battery should last a long time between charges. The screen is semi-matte, somewhere between glossy and matte. I found it fine for reading, and you can still cut an X4 screen protector to size.

The biggest drawback here is the thickness: it's almost three times as thick as the OnePage. But if you like bulky gadgets, this one is right up your alley.

![Image3](./assets/diy-readers/onepage-and-ws397.jpg)

So, should you buy the Waveshare dev board?

Yes, if you enjoy building things yourself. There's genuine satisfaction in turning an inexpensive dev board into a reader of your own. You also get the option to replace the battery down the line. Compared with the Seeed Studio Sticky, you can save around $20, but you'll have to assemble it yourself, and you'll miss out on the touchscreen.

## Yet to come

![Image4](./assets/diy-readers/silkscreen.jpg)

You can't write a post about DIY e-readers without mentioning Silkscreen, by [Ian Chasse](https://github.com/iandchasse).

Its focus is repairability, pushed almost to the point of insanity. Ian chose every component so it can be replaced easily, and he designed the PCB to fit a wide range of e-reader sizes. Like the Waveshare board, Silkscreen runs on the ESP32-S3. Unlike the Waveshare, it supports a touchscreen and a frontlight.

CrossPoint doesn't support Silkscreen, but Ian maintains his own fork of CrossPoint. If you move fast, you might still get into the first batch he plans to sell.

More at [silkscreenreader.com](https://silkscreenreader.com).

## Join the Discussion

So, what do you think? What's your reason for building your own e-reader? Share your stories and photos in [the GitHub discussion](https://github.com/crosspoint-reader/crosspoint-reader/discussions/4749)!

---

NOTE: All AliExpress links in this article are affiliate links. If you click one before checking out, the CrossPoint developers get a small commission on everything in your cart. It's a great way to support development without spending an extra cent.
