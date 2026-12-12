#!/usr/bin/env python3
"""idealistic.company with css that internet explorer 11 understands too. usage: build_plain_site.py <output folder>"""
import json as _json
import re
import sys
from html import escape, unescape
from pathlib import Path
from urllib.parse import quote

ROOT = Path(sys.argv[1])

SITE = "https://idealistic.company"
BRAND = "iDEALISTIC®"
COMPANY = "Idealistic OÜ"
COMPANY_DETAILS = "https://ariregister.rik.ee/eng/company/17320016/Idealistic-OÜ"
# where to find the company (vagdedes.com is his own, on his page): our short links (cloudflare redirect rules on
# idealistic.company, so a handle can change without the website), and where each leads, for crawlers
COMPANY_LINKS = [("X", "@idealisticHQ", "x", "https://x.com/idealisticHQ"),
                 ("Instagram", "idealistic.company", "instagram", "https://instagram.com/idealistic.company"),
                 ("Facebook", "idealistic.business", "facebook", "https://facebook.com/idealistic.business"),
                 ("WhatsApp", "a message to us", "whatsapp", None),
                 ("Telegram", "@idealisticBot", "telegram", "https://t.me/idealisticBot"),
                 ("Discord", "our server", "discord", None),
                 ("GitHub", "IdealisticCompany", "github", "https://github.com/IdealisticCompany")]
ADDRESS = "Järvevana tee 9, Tallinn, 11314, Estonia"
REGISTRY_CODE = COMPANY_DETAILS.split("/company/")[1].split("/")[0]
# its vat number expired: shown only so the company can be identified by it
VAT_NUMBER = "EE102979466"
TRADEMARK_URL = "https://euipo.europa.eu/eSearch/#details/trademarks/019353308"
TRADEMARK_NUMBER = "019353308"
# we always answer from this address
REPLY_EMAIL = "idealistic.enterprises@gmail.com"
# it only sends replies: everyone writes to SEND_EMAIL
REPLY_HINT = "Replies only. Emails sent to this address are ignored: write to send@idealistic.email instead."
# where everyone writes to us, from their own email (the Email page opens it in gmail, outlook and others)
SEND_EMAIL = "send@idealistic.email"
# the plans, in order (each also has its own domain, idealistic.<plan>)
PLANS = ["plus", "vip", "red", "navy", "pro", "pink", "blue"]
# applying is an email to us: the Email page starts it with this subject
APPLY_LINK = "/idealistic.help/?subject=" + quote(f"Work at {BRAND}")
# where the doremi.chat backend answers (the install page calls it)
API = "https://api.doremi.chat"
CURRENT = ' aria-current="page"'
NOOPENER = ' rel="noopener"'
NL = "\n"
SUPPORT_NOTE = "Support is answered by humans, so delays may apply."
YEAR = "2026"

NAV = [
    ("doremi", "doremi.chat", "/"),
    ("keeper", "idealistic.chat", "/idealistic.chat/"),
    ("sheer", "sheer.wtf", "/sheer.wtf/"),
    ("club", "Club", "/idealistic.club/"),
    ("shop", "Shop", "/idealistic.shop/"),
    ("news", "News", "/idealistic.news/"),
    ("faq", "Help", "/idealistic.help/"),
    ("app", "idealistic.app", "/idealistic.app/"),
    ("ai", "AI", "/idealistic.ai/"),
    ("radio", "Radio", "/radio/"),
    ("click", "Click", "/idealistic.click/"),
]
# not in the row at the top: news is above every page's footer (the latest three), click is its icon, here and there
# on every page, and help is a small icon between the bell and your account
OFF_NAV = {"news", "click", "faq"}
LEGAL_NAV = [
    ("terms_of_use", "Terms of Use", "/legal/terms_of_use/"),
    ("privacy_policy", "Privacy Policy", "/legal/privacy_policy/"),
    ("user_data_deletion", "Data deletion", "/legal/user_data_deletion/"),
    ("company", "Company", "/about/"),
]
# ---------- what's ours: the help page's faq lists it all ----------
# products that aren't out yet: their pages say coming soon
COMING_SOON = ["sheer.wtf"]
# maintenance: True closes a product (or "all" of them). its pages say so at the top, and the backend (its own
# Constants.MAINTENANCE, set the same) tells whoever writes and does nothing else
MAINTENANCE = {"all": False, "doremi.chat": False, "idealistic.chat": False, "sheer.wtf": False}
# each product's pages
PRODUCT_PATHS = {"doremi.chat": ("/", "/doremi.chat/", "/account/"), "idealistic.chat": ("/idealistic.chat/",), "sheer.wtf": ("/sheer.wtf/",)}
# our products first, then the rest by name
PRODUCTS = ["doremi.chat", "idealistic.chat"] + COMING_SOON
# what we make, in one line (home, under its welcome): the about page's words
MADE_LINE = f"{BRAND} is made by {COMPANY}. We make doremi.chat, idealistic.chat and sheer.wtf (coming soon)."
# what's open now and what's soon, said the same on home, help, news and club: the chat on the web is open and free,
# the apps (LIVE_APPS is empty), the plans (CHECKOUT is empty) and renting names aren't yet
NOW_LINE = "Free on the web now. In your apps soon."
PLANS_SOON = "Plans open soon."
START_FREE = "Start free now."
# domains we own and rent names on (Shop): each name is a subdomain, a directory and, if wanted, an email address
# (alice.needs.mom, needs.mom/alice, alice@needs.mom). each has its page, /shop/<domain>/
RENTALS = ["needs.mom", "dms.exposed", "cringe.rip", "argument.win"]
RENT_PRICE = "1.99"
# a rented name leads to a link its renter picks, changed whenever they like (on their account page, or Iname in
# doremi.chat). the backend checks it each time: only someone's own profile, a group or a place of ours (NAME_LEADS),
# never NAME_NEVER. the help answer (NAME_QUESTION) lists both
NAME_QUESTION = "What can a rented name lead to?"
# where it can lead, by their logos (simple icons, cc0, each in its colour, in /assets/img/platforms): under each line
# in help; the shop lists them all (SHOP_LEADS). linkedin isn't in simple icons, so it's words only
PLATFORMS = {"instagram": "Instagram", "tiktok": "TikTok", "x": "X", "youtube": "YouTube", "twitch": "Twitch",
             "facebook": "Facebook", "bluesky": "Bluesky", "threads": "Threads", "mastodon": "Mastodon", "reddit": "Reddit",
             "github": "GitHub", "pinterest": "Pinterest", "snapchat": "Snapchat", "soundcloud": "SoundCloud",
             "bandcamp": "Bandcamp", "patreon": "Patreon", "telegram": "Telegram", "discord": "Discord",
             "whatsapp": "WhatsApp", "signal": "Signal"}
NAME_GROUPS = ["telegram", "discord", "whatsapp", "signal", "facebook"]
NAME_LEADS = [
    ("Your profile, or your page's", "Instagram, TikTok, X, YouTube, Twitch, Facebook, LinkedIn, Bluesky, Threads, "
                                     "Mastodon, Reddit, GitHub, Pinterest, Snapchat, SoundCloud and the like.",
     [p for p in PLATFORMS if p not in NAME_GROUPS or p == "facebook"]),
    ("A group or a channel", "Telegram, Discord, WhatsApp or Signal, or a Facebook group.", NAME_GROUPS),
    ("Our own places", "A doremi.chat channel or your link to add you, or an idealistic.chat group.", []),
]


def platform_logos(slugs):
    """a row of small logos, each with its platform's name"""
    return ('<span class="platforms">'
            + "".join(f'<img src="/assets/img/platforms/{p}.svg" width="18" height="18" alt="{PLATFORMS[p]}" title="{PLATFORMS[p]}">'
                      for p in slugs) + "</span>")
NAME_NEVER = "adult content, gambling or crypto, link shorteners, or a page that asks you to sign in or pay"


# the shop shows them all, right there: each kind of place with its platforms, logo and name (linkedin by its name)
SHOP_LEADS = [
    ("Profiles", "Your profile, or your page's.",
     [p for p in PLATFORMS if p not in NAME_GROUPS] + ["facebook", "linkedin"]),
    ("Groups and chats", "A group or a channel, or a Facebook group.", NAME_GROUPS),
]


def platform_chips(slugs):
    """each platform as a chip: its logo and its name"""
    def chip(p):
        name = PLATFORMS.get(p, "LinkedIn")
        logo = f'<img src="/assets/img/platforms/{p}.svg" width="18" height="18" alt="">' if p in PLATFORMS else ""
        return f'<span>{logo}{name}</span>'
    return '<div class="platform-list">' + "".join(chip(p) for p in slugs) + "</div>"


def shop_leads():
    """where a rented name can lead, all of it: profiles, groups, ours, and never"""
    return grid([card(f'<span class="title">{who}</span><p class="muted small">{what}</p>{platform_chips(slugs)}')
                 for who, what, slugs in SHOP_LEADS]
                + [card('<span class="title">Our own places</span><p class="muted small">A doremi.chat channel or your link '
                        'to add you, or an idealistic.chat group.</p>'
                        f'<span class="title">Never</span><p class="muted small">{NAME_NEVER[0].upper() + NAME_NEVER[1:]}.</p>')], 340)
# names no one rents: brands, official bodies, words that pass for us or for a sign-in, and our own. a name that has
# one of the RESERVED_PARTS in it is out too (paypal-login, apple-support). the worker has the same (Constants.RESERVED)
RESERVED = ["idealistic", "doremi", "sheer", "admin", "administrator", "root", "www", "mail", "email", "api", "app", "abuse",
            "postmaster", "hostmaster", "webmaster", "noreply", "no-reply", "info", "help", "support", "billing", "account",
            "accounts", "security", "police", "gov", "government", "president", "official", "court", "army", "nhs", "irs",
            "fbi", "cia", "un", "eu", "who", "apple", "google", "gmail", "microsoft", "outlook", "amazon", "meta", "facebook",
            "instagram", "whatsapp", "messenger", "telegram", "discord", "tiktok", "snapchat", "x", "twitter", "youtube",
            "netflix", "spotify", "paypal", "stripe", "visa", "mastercard", "amex", "revolut", "binance", "coinbase",
            "cloudflare", "hetzner", "openai", "chatgpt", "anthropic", "claude", "samsung", "sony", "nintendo", "steam"]
RESERVED_PARTS = ["login", "signin", "verify", "secure", "official", "support", "bank", "wallet", "password", "recovery"]
# names each domain takes at most
RENT_CAP = 3400
# doremi.chat's backend: the chat, the examples and notifications
API_HOST = "api.doremi.chat"
# doremi.chat's sign-in and confirmation emails come from here (the backend's wrangler.jsonc, EMAIL_FROM)
SIGNIN_EMAIL = "noreply@idealistic.company"
# the domains we own that aren't in the navigation. add new ones here
OTHER_DOMAINS = {"idealistic.company", "idealistic.email", "idealistic.ai", "idealistic.app", "idealistic.download",
                 "idealistic.business"}
# where a domain without a page of its own leads
LEADS_TO = {"idealistic.business": "our company page", "idealistic.app": "the app's checks"}
# idealistic.chat, the topic keeper in telegram groups and discord channels: adding it to either
TG_ADD = "https://t.me/IdealisticBot?startgroup=true&admin=delete_messages"
DC_ADD = "https://discord.com/oauth2/authorize?client_id=1326362116747169792&scope=bot%20applications.commands&permissions=274878000128"
# every domain we own: the navigation's (/<domain>/), doremi.chat, one per plan
# and the others. every address on them reaches us (cloudflare email routing)
OWNED_DOMAINS = sorted({path.strip("/") for _, _, path in NAV + LEGAL_NAV if re.fullmatch(r"/[a-z]+\.[a-z]+/", path)}
                       | {"doremi.chat"} | {f"idealistic.{plan}" for plan in PLANS} | OTHER_DOMAINS,
                       key=lambda d: (PRODUCTS.index(d) if d in PRODUCTS else len(PRODUCTS), d))


def owned_line(domain):
    """a domain of ours, as a link: to its page here, or to the domain itself when it has none"""
    note = " (coming soon)" if domain in COMING_SOON else f" (leads to {LEADS_TO[domain]})" if domain in LEADS_TO else ""
    href = "/" if domain == "doremi.chat" else f"/{domain}/" if domain not in OTHER_DOMAINS else f"https://{domain}"
    out = f'<a href="{href}"{NOOPENER if href.startswith("http") else ""}>{domain}</a>'
    return out + note + (f", and {API_HOST}, its backend" if domain == "doremi.chat" else "")

def e(value: str) -> str:
    return escape(value, quote=True)


# the release list: one email when doremi.chat is out in the apps (site.js sends it, the backend emails a link to confirm)
# a release list's form: doremi.chat's, or another product's own list (data-list)
def release_form(where, list_=""):
    mark = f' data-list="{list_}"' if list_ else ""
    return f'''<form class="release" data-release{mark} data-api="{API}" novalidate>
<label for="release-{where}" hidden>Your email</label>
<input class="field" id="release-{where}" type="email" autocomplete="email" inputmode="email" maxlength="254" placeholder="you@example.com">
<button type="submit" class="btn s">Tell me</button>
<span class="muted small release-said" role="status"></span>
</form>'''


# ---------- News: (slug, "YYYY-MM-DD", title, one-line summary, [paragraphs]) ----------
class Raw(str):
    """A story paragraph written as HTML (for links); every other paragraph is plain text."""


NEWS = [
    ("sheer-wtf-launching-soon", "2026-12-10", "sheer.wtf is launching soon",
     "A new product by iDEALISTIC®, on its way, next to doremi.chat. The launch date comes soon.",
     ["sheer.wtf is our next product, on its way, next to doremi.chat. You will find it here when it is ready.",
      "A few are trying a preview already.",
      Raw('More on <a href="/sheer.wtf/">sheer.wtf</a>. We will announce the launch date here soon.')]),
    # live now: the story keeps its old address, so links to it still work
    ("idealistic-chat-launching-soon", "2026-12-09", "idealistic.chat: free in Telegram and Discord now",
     "For owners and admins: keeps your Telegram groups and Discord servers on their topic. Free for 5,000 messages a day.",
     ["idealistic.chat is out now, for owners and admins: it keeps your Telegram groups and Discord servers on their topic.",
      "An admin writes /topic and a few words, like /topic jazz guitar. Off the topic? A short nudge, the message "
      "moved out, or a private report to you. You choose.",
      "It's free for 5,000 messages a day in each group, and it keeps none of your messages.",
      "Not to be confused with doremi.chat, for everyone: where you meet people who love what you love.",
      Raw(f'Add it to <a href="{TG_ADD}">Telegram</a> or <a href="{DC_ADD}">Discord</a>. More on <a href="/idealistic.chat/">idealistic.chat</a>.')]),
    ("shop-launching-soon", "2026-12-07", "Shop is launching soon",
     "Rent a name of your own on one of our domains: a website, a page and an email address, for one small price.",
     [f"Shop is our next launch: a name of your own on one of our domains, {', '.join(RENTALS[:-1])} or {RENTALS[-1]}.",
      f"A name is three things at once. Pick alice on {RENTALS[0]}, and you get alice.{RENTALS[0]}, your subdomain, "
      f"{RENTALS[0]}/alice, your page address, and alice@{RENTALS[0]}, forwarded to your own email if you want it.",
      f"Each name is €{RENT_PRICE} a month + VAT, for all three. There are up to {RENT_CAP:,} names on each domain, first come.",
      "Renting one starts with an email to us with your name in it. We check it and confirm by email, with how to pay. "
      "Once it's yours, it shows on your account page, under Your names.",
      "We will announce the launch date here soon."]),
    ("doremi-chat-launching-soon", "2026-11-26", "doremi.chat: free on the web now, in your apps soon",
     f"Meet people who share your interests. {NOW_LINE}",
     ["doremi.chat helps you meet people who share your interests, without a new app to install. It's free on the web "
      "at doremi.chat now, and soon in WhatsApp, Telegram, Messenger, Instagram and Discord.",
      "You just chat about what you love. doremi.chat finds people and channels who share it: small groups with 5 "
      "seats for everyone, each with its own name, from do to sol (la comes with idealistic.vip, la and si with idealistic.red and idealistic.navy), and you can add the people "
      "you click with as contacts.",
      "doremi.chat is free to use. The idealistic.club plans give you more room, seats in full channels and AI that "
      "answers questions about your discoveries, channels and contacts.",
      "Your messages are deleted after 30 days, no one at Idealistic reads your conversations, and you can get a "
      "copy of everything we keep or delete it all with a single message.",
      f"{PLANS_SOON} {START_FREE}",
      Raw("<b>Want one email when it's out in your apps?</b> Leave your email: we send it a link to confirm, and "
          "every email from the list has a link to leave it.<br>" + release_form("news"))]),
    ("warren-buffett-in-our-design", "2026-12-09", "Warren Buffett, in how this website is made",
     "Plain CSS, so this website works even in the oldest browsers: to him, the trajectory always mattered more than the speed.",
     ["Warren Buffett died on the 1st of December 2026. His website was always plain HTML.",
      "I went to Warren Buffett’s website to see if it was still plain HTML, because I was making a similar choice: "
      "plain CSS, so this website works even in the oldest browsers. I made a huge decision for my company based on "
      "him, on the very day he died, without knowing it at all. When I found out, a deep sense of loss came over me, "
      "for a man I never met, yet who reached so far that I felt his death as pain.",
      "That choice is how this website is made. Its CSS is plain, and works even in browsers no one supports anymore, "
      "Internet Explorer 11 included. Each device's own look, on iPhone and iPad, Android, Mac, Windows and Linux, "
      "is added on top of it, so a browser that doesn't understand it keeps the plain one, and nothing breaks.",
      "To him, the trajectory always mattered more than the speed. So nothing goes in that leaves an old browser "
      "behind, even when it would be quicker.",
      Raw('And plain HTML, the way his website was, is a look of its own here: Plain HTML, under Look in '
          '<a href="/account/">your account</a>, beside Plain CSS.'),
      Raw("<b>In memory of Warren Buffett, always.</b>")]),
]
import os as _os
if _os.environ.get("NEWS_SAMPLE"):  # only for local testing: never set when building the real site
    NEWS = [("sample-story", "2026-11-21", "A sample story", "This is how a story looks in the list.",
             ["The first paragraph of the story.", "A second paragraph, to show the spacing."])]
NEWS = sorted(NEWS, key=lambda story: story[1], reverse=True)
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]


def news_date(iso: str) -> str:
    year, month, day = iso.split("-")
    return f"{int(day)} {MONTHS[int(month) - 1]} {year}"
# the apps' logos (Simple Icons, CC0, in /assets/img/brands) are their owners' trademarks: the page says so
APP_BRANDS = {
    "WhatsApp": "WhatsApp is a trademark of Meta Platforms, Inc.",
    "Telegram": "Telegram is a trademark of its respective owner.",
    "Messenger": "Messenger is a trademark of Meta Platforms, Inc.",
    "Instagram": "Instagram is a trademark of Meta Platforms, Inc.",
    "Discord": "Discord is a trademark of Discord Inc.",
}
MAIL_GLYPH = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 7.5 8 5.5 8-5.5"/></svg>'

# ---------- Club ----------
# five plans, one price: 4.99 a month (euros, or dollars outside europe: site.js picks by country, Stripe charges the
# same way). each has its own character, a real pro and a real con, so none is perfect: that's why they cost the
# same. one at a time: pick the one that fits, switch any time. seven, like a channel's seats.
# (plan, character, pros in green, cons in red, what stays as free in gray)
PLAN_PRICE = "4.99"
PLAN_CHARACTERS = [
    ("plus", "the collector", ["50 saved searches for people", "100 contacts", "Only what you write shapes your discovery"], ["No seat in a full channel", "1 channel at a time"], []),
    ("vip", "the guest", ["Gets in when a channel is full", "2 channels at once", "Its links bring a friend into full channels", "First to hear of new channels",
                          "Arrives with an entrance", "Writes to strangers directly"], ["Only 20 contacts"], ["10 saved searches for people"]),
    ("red", "the explorer", ["4 channels at once", "Seats la and si in full channels", "Busy nearby, wider", "Wormholes anywhere", "Travel counts double"],
     ["Only 10 saved searches for people", "How closely messages must match you: 60%"], ["20 contacts"]),
    ("navy", "the priority", ["A seat in every full channel"], ["1 channel at a time"],
     ["How closely messages must match you: 80%", "10 saved searches for people, 20 contacts"]),
    ("pro", "the thinker", ["100 Ibot questions a day, on your own channels too"], ["No seat in a full channel"], ["Free limits otherwise"]),
    ("pink", "the open heart", ["More people reach you"], ["How closely messages must match you: 30%", "1 channel at a time"], ["Free limits otherwise"]),
    ("blue", "the keeper", ["Quiet channels stay open 4 weeks", "Only what you write shapes your discovery"], ["No seat in a full channel", "1 channel at a time"], ["Free limits otherwise"]),
]
# how close a message must be is the plan's: 70% or less counts against it (red), 90% or more for it (green), in
# between neither (gray). 70% is everyone's unless said, so it's only said once, on FREE
CHARACTER = {slug: (who, pros, cons, same) for slug, who, pros, cons, same in PLAN_CHARACTERS}
# seven plans, seven notes: each its own, do to si (FREE has none). only a name: seats in a channel stay as they are
PLAN_NOTE = {"plus": "do", "vip": "re", "red": "mi", "navy": "fa", "pro": "sol", "pink": "la", "blue": "si"}
# what people read: a plan by its name (notes are for seats, and a plan called re is too close to the seat re)
PLAN_NAME = {slug: slug.capitalize() for slug in PLANS}
# what every plan adds to FREE, said once above the cards: the radio's perk and the longer channel links (worker:
# INVITE_FOR_PLAN) are any plan's, like the 20 ibot questions on your own channels
EVERY_PLAN = ["20 Ibot questions a day on your own channels", "Skip songs on Radio", "Channel links work a month, not a week"]
# the ai, per feature, on every plan: Ibot (the same for all; any plan adds 20 on their own channels, pro 100)
AI_BOT = "10 Ibot questions a day"
AI_FULL = "20 Ibot questions a day on your own channels"
FREE_LIMITS = "10 saved searches for people and 20 contacts, and messages that match you 70% or more"
# the real word for a saved search, said when the pointer is on it
SAVED_TERM = "Saved discoveries"


def saved_term(html):
    return html.replace("saved searches for people", f'<span title="{SAVED_TERM}">saved searches for people</span>')
# Stripe Payment Links (Stripe Managed Payments is the merchant of record), 4.99 a month each, they load in the
# whole window (data-top), never in the panel: Stripe's checkout refuses to load in a frame. none yet for the plans
# as they are now: their buttons say soon
CHECKOUT = {}
HINTS = {
    "50 saved searches for people": "A discovery is one search for people who share your interests, and the channels it "
                            "found. Idiscover save saves it as it is, Idiscover back comes back to that save, Idiscover new starts "
                            "another. Travelling in sheer.wtf changes it too, and each save is a waypoint you can go back "
                            "to there as well. Free accounts save 10.",
    "100 contacts": "People you connect with: Iconnect re in a channel, or Iconnect and their username, and how close (friend, family, work…). You can write to contacts from "
                    "anywhere, and you both see each other's username. Free accounts get 20.",
    "Gets in when a channel is full": "A channel holds 5 people, named do, re, mi, fa and sol. When all 5 seats are "
                                      "taken, Vip still gets you in, as la, the 6th seat.",
    "Seats la and si in full channels": "When all 5 seats are taken, Red still gets you in, as la or si, the 6th and "
                                        "7th seats. No channel holds more than 7.",
    "2 channels at once": "Free accounts are in one channel at a time: joining another leaves the one you've been "
                          "quiet in the longest. Vip keeps you in 2, each its own conversation.",
    "4 channels at once": "Red keeps you in 4 channels at once, each its own conversation. Channels you opened count "
                          "once someone joins them.",
    "A seat in every full channel": "When a channel is full, even la and si, Navy still gets you in: the member who "
                                    "joined last without a plan gives up their seat for you, and is only told their "
                                    "channel changed.",
    AI_FULL: "Ibot also answers about your own discoveries, channels and contacts, such as \u201cwhich of my channels "
             "talks most about jazz?\u201d: 20 a day with any plan, then the 10 everyone gets. Pro gives 100.",
    AI_BOT: "Ibot, your bot, answers questions about doremi.chat, only to you. Everyone gets 10 a day, whatever "
            "their plan.",
    "100 Ibot questions a day, on your own channels too": "Everyone can ask Ibot 10 questions a day, and every plan 20 "
                                                    "more that know your own channels. With Pro, 100 a day, wherever you ask, also answer "
                                                    "about your discoveries, channels and contacts, such as \u201cwhich "
                                                    "of my channels fits me best, and why?\u201d.",
    "Busy nearby, wider": "While your channel is quiet, the chat shows busy channels near your discovery, a few "
                          "lines each. Red sees them from further away, twice as many, and in the strip at the top too.",
    "Wormholes anywhere": "In sheer.wtf, Red opens a wormhole to any address or channel you search for, a planet "
                          "three levels deep (/music/jazz/organ-trios) or a moon of it, four, and goes through it at "
                          "once: no flying there first.",
    "Travel counts double": "Where you go in sheer.wtf shapes your discovery: a dock as much as a message, passing close "
                            "a fifth of one. With Red, twice that.",
    "Its links bring a friend into full channels": "A channel's link lets whoever opens it join. When Vip shares it, "
                                                   "they still get in when all 5 seats are taken, as la or si.",
    "First to hear of new channels": "A new channel reaches the people who love what it's about. Vip hears of it "
                                     "first, everyone else a couple of minutes later.",
    "Arrives with an entrance": "When you join a channel, the others see you arrive in Vip's gold on the web, for a "
                                "moment. In the apps, it's the usual line.",
    "Writes to strangers directly": "Everyone can write to their contacts alone, with @ and a message. Vip also writes "
                                    "to strangers in a channel you share, @re hi: two messages until they answer, and "
                                    "never to someone who said *nobody.",
    "Only what you write shapes your discovery": "What you write in channels shapes your discovery, so what you find keeps "
                                                "up with what you talk about. For most plans, what others say there counts "
                                                "a quarter as much; with Plus and Blue, only your own words do.",
    "More people reach you": "Pink lets messages from as low as 30% close reach you: more people, more surprises.",
    "How closely messages must match you: 30%": "How close a message must be comes with your plan: 70% for most. At 30%, more "
                                         "of what reaches you isn't quite you.",
    "How closely messages must match you: 60%": "How close a message must be comes with your plan: 70% for most. At 60%, a few more "
                               "reach you, a little further from you.",
    "How closely messages must match you: 80%": "Navy lets fewer reach you, from 80%: nearer to you.",
    # what every plan adds: the radio page's words, and help's
    "Skip songs on Radio": "With a Club plan or a name on our domains, skip songs, and tap any song on Radio to play it.",
    "Channel links work a month, not a week": "When a channel opens, its link comes with it: share it anywhere, and "
                                              "whoever opens it can join. It works for a week, or a month when you have any plan. "
                                              "With Vip, they get in even when it's full.",
    "Quiet channels stay open 4 weeks": "A channel closes after a week without a message. With Blue in it, it stays "
                                        "open through four, for everyone in it.",
}
VAT_HINT = ("Prices are without VAT or sales tax. Your country's is added at checkout; if you buy for a business, "
            "enter your VAT number there to remove it.")
# every plan has its own address (idealistic.company/idealistic.pro/): the club page with that plan picked
# notifications for people writing in their messaging apps: web notifications (no app stores, they take far too big
# a cut), turned on in doremi.chat's Chat tab once per device and browser: install.js works out which pair you're on
INSTALL_DEVICES = [
    ("iphone", "iPhone and iPad", "Safari, Chrome, Firefox, Edge",
     ["Tap Share, then Add to Home Screen.",
      "Open iDEALISTIC® from your Home Screen and sign in.",
      "Tap the bell at the top, then Turn on notifications, and allow them."]),
    ("android", "Android", "Chrome, Firefox, Edge, Samsung Internet",
     ["Sign in on doremi.chat.", "Tap the bell at the top, then Turn on notifications, and allow them."]),
    ("mac", "Mac", "Safari, Chrome, Firefox, Edge",
     ["Sign in on doremi.chat.", "Click the bell at the top, then Turn on notifications, and allow them."]),
    ("windows", "Windows and Linux", "Chrome, Firefox, Edge",
     ["Sign in on doremi.chat.", "Click the bell at the top, then Turn on notifications, and allow them."]),
]



# ---------- the look: one stylesheet, written only with what internet explorer 11 already understood ----------
# (border-radius, box-shadow, gradients, flexbox, multi-column, media queries, transitions, keyframes). no css
# variables, no grid, no clamp, no sticky, no backdrop-filter: the build refuses them (CSS_BANNED)


# a word's explanation, written into the text as a mark: write() turns it into an ⓘ that shows it underneath
def hint(text: str) -> str:
    return "\x00" + text + "\x01"


# ---------- icons (24 by 24, drawn with a line) ----------
NAV_ICONS = {
    "home": '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v10.5a1 1 0 0 0 1 1H10v-6h4v6h3.5a1 1 0 0 0 1-1V9"/>',
    "doremi": '<path d="M20.5 12a8.5 8.5 0 0 1-12.4 7.6L3.5 21l1.4-4.4A8.5 8.5 0 1 1 20.5 12z"/><path d="M10.5 14.6V8.4l4.5-1v6.1"/><circle cx="9.2" cy="14.7" r="1.4"/><circle cx="13.7" cy="13.6" r="1.4"/>',
    "club": '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    "apps": '<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
    "community": '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c0-3.2 2.5-5.6 5.5-5.6s5.5 2.4 5.5 5.6"/><circle cx="17" cy="9.5" r="2.5"/><path d="M15.8 14.3c2.6.3 4.7 2.4 4.7 5.2"/>',
    "news": '<path d="M5 4.5h11.5a1 1 0 0 1 1 1V18a1.5 1.5 0 0 0 3 0V8.5h-3"/><path d="M5 4.5a1 1 0 0 0-1 1V18a1.5 1.5 0 0 0 1.5 1.5h15"/><path d="M7.5 8h6.5M7.5 11.5h6.5M7.5 15h4"/>',
    "faq": '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.4"/><path d="M12 16.6v.1"/>',
    "email": '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 7.5 8 5.5 8-5.5"/>',
    "sales": '<path d="M3.5 12.6V5a1.5 1.5 0 0 1 1.5-1.5h7.6a1.5 1.5 0 0 1 1.1.4l6.9 6.9a1.5 1.5 0 0 1 0 2.1l-7.6 7.6a1.5 1.5 0 0 1-2.1 0l-6.9-6.9a1.5 1.5 0 0 1-.5-1z"/><circle cx="8" cy="8" r="1.6"/>',
    "discounts": '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
    "giveaways": '<rect x="3.5" y="8.5" width="17" height="4" rx="1"/><path d="M5 12.5v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/><path d="M12 8.5v12"/><path d="M12 8.5C10.5 5 7 4.2 6.6 6.4 6.2 8.5 9.5 8.5 12 8.5zM12 8.5c1.5-3.5 5-4.3 5.4-2.1.4 2.1-2.9 2.1-5.4 2.1z"/>',
    "ads": '<path d="M9 9l11 4-4.8 1.6L13.6 19.5z"/><path d="M5.5 3.5l1.2 2.4M3 8l2.6.6M11.5 3.2l-.9 2.6"/>',
    "work": '<rect x="3.5" y="7.5" width="17" height="12.5" rx="2.5"/><path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5"/><path d="M3.5 12.5h17"/>',
    "terms_of_use": '<path d="M7 3.5h7l4.5 4.5v11.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z"/><path d="M14 3.5V8h4.5"/><path d="M9 12.5h6M9 16h6"/>',
    "privacy_policy": '<path d="M12 3.5 5.5 6v5c0 4.3 2.8 7.9 6.5 9.5 3.7-1.6 6.5-5.2 6.5-9.5V6z"/><path d="m9.3 12 1.9 1.9 3.6-3.6"/>',
    "user_data_deletion": '<path d="M4.5 7h15"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l.9 12.6a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7"/><path d="M10.2 11v6M13.8 11v6"/>',
}
FOOTER_SVGS = {
    "community": '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c0-3.2 2.5-5.6 5.5-5.6s5.5 2.4 5.5 5.6"/><circle cx="17" cy="9.5" r="2.5"/><path d="M15.8 14.3c2.6.3 4.7 2.4 4.7 5.2"/>',
    "ads": '<path d="M9 9l11 4-4.8 1.6L13.6 19.5z"/><path d="M5.5 3.5l1.2 2.4M3 8l2.6.6M11.5 3.2l-.9 2.6"/>',
    "work": '<rect x="3.5" y="7.5" width="17" height="12.5" rx="2.5"/><path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5"/><path d="M3.5 12.5h17"/>',
    "ai": '<path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    "doc": '<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/><path d="M9.5 12h6M9.5 15.5h6"/>',
    "news": '<path d="M5 4.5h11.5a1 1 0 0 1 1 1V18a1.5 1.5 0 0 0 3 0V8.5h-3"/><path d="M5 4.5a1 1 0 0 0-1 1V18a1.5 1.5 0 0 0 1.5 1.5h15"/><path d="M7.5 8h6.5M7.5 11.5h6.5M7.5 15h4"/>',
    "trademark": '<circle cx="12" cy="12" r="8.5"/><path d="M10 16.5v-9h3a2.5 2.5 0 0 1 0 5h-3M13 12.5l2.5 4"/>',
    "company": '<path d="M4.5 20.5V6.5l7-3 7 3v14"/><path d="M3 20.5h18"/><path d="M9 9.5h1.5M13.5 9.5H15M9 13h1.5M13.5 13H15M10.5 20.5v-3.5h3v3.5"/>',
}
INSTALL_ICONS = {
    "iphone": '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    "android": '<rect x="6.5" y="2.5" width="11" height="19" rx="2"/><path d="M6.5 5.5h11M6.5 18h11"/>',
    "mac": '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M1.5 19.5h21"/>',
    "windows": '<rect x="3" y="4" width="18" height="13" rx="1.5"/><path d="M9 20.5h6M12 17v3.5"/>',
}
CLIP_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m20.5 11.5-8.3 8.3a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l8-8"/></svg>'
MIC_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>'
SEND_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3 10.5 13.5"/><path d="M21 3l-6.5 18-4-7.5L3 9.5z"/></svg>'
BELL_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>'
OUT_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4.5h4a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-4"/><path d="M10 16.5 5.5 12 10 7.5M5.5 12H15"/></svg>'
DOREMI_STEP_ICONS = {
    "notify": '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2H4.5z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    "join": '<path d="M9 4 7 20M17 4l-2 16M4.5 9h16M3.5 15h16"/>',
    "talk": '<path d="M20.5 12a8.5 8.5 0 0 1-12.4 7.6L3.5 21l1.4-4.4A8.5 8.5 0 1 1 20.5 12z"/>',
    "own": '<path d="M12 5v14M5 12h14"/>',
}
WEB_GLYPH = ('<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/>'
             '<path d="M12 3.5c2.4 2.5 3.6 5.4 3.6 8.5s-1.2 6-3.6 8.5c-2.4-2.5-3.6-5.4-3.6-8.5s1.2-6 3.6-8.5z"/></svg>')
# ---------- doremi.chat ----------
# doremi.chat: coming soon. you write in the messaging app you already use, and everyone's messages come to you as
# notifications (web notifications). the page shows that instead of explaining it: your app on one side, your
# notifications on the other, playing step by step while the steps next to them light up
# no fading sections and nothing floating: the page sits inside the blurred panel, and moving blur flickers
# what plays in the example isn't written here: demo accounts play it for real (api.doremi.chat/showcase, scene)
# and doremi.js shows what came back
# plans named in a description, {vip} or {red}, become links to them (people should be able to click straight there)
PLAN_LINKS = {f"{{{plan}}}": f'<a href="/idealistic.{plan}/">idealistic.{plan}</a>' for plan in PLANS}

# who turns messages into numbers: workers ai, cloudflare's (the backend's src/embed.ts, EMBED_MODEL)
EMBEDDER = "Google’s open-source EmbeddingGemma model, run by Cloudflare"
# on the page: short lines, the full story in the hints and the Privacy Policy
DOREMI_PRIVACY_LINES = [
    ('<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
     "No email? Your account lasts 24 hours.",
     hint("Write anything and you have an account right away, without an email. It's deleted after 24 hours with "
          "everything in it, unless you add your email first. Your account page counts down. Until then it gets "
          "less: your new channels reach the closest 3, 5 saved searches for people, no contacts, 30 messages an hour, and "
          "what you write doesn't change the universe: it doesn't take a helper's place, and a channel of yours "
          "leaves no black hole when it ends. Your email lifts it all at once.")),
    ('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
     "Your messages are kept for 30 days.",
     hint(f"To match you, what you send is turned into numbers that describe its topics, with {EMBEDDER}, "
          "where doremi.chat runs. First, a language model there spells out its slang and names in one line, "
          "never kept. We keep those numbers until you delete your account.")),
    ('<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2H4.5z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
     "Notifications are encrypted for your browser.",
     hint("Only the browser you turned them on in can read them. The services that deliver them can't.")),
    ('<path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8z"/>',
     "AI only reads what you share.",
     hint("Ibot only reads messages you posted in channels you share with the person asking, "
          "and the 🤖 helpers read a quiet channel's latest messages to answer you there. Ibot off keeps yours from both.")),
    ('<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
     "Open channels can be read on sheer.wtf.",
     hint("An open channel's recent messages may show there, each under its writer's seat (do, re…): signed in, "
          "people see the username instead, unless you turned yours off. Never your name, number or email. Messages "
          "between contacts never show.")),
    ('<path d="M12 4v10M8 10l4 4 4-4"/><path d="M5 19h14"/>',
     "Your account: a copy of what you pick, or delete it all.",
     hint("Signed in here, Your account downloads a file with what you tick: your account, discoveries, devices, and "
          "each contact and channel. One download an hour. Deleting asks you to confirm first.")),
]

# ---------- FAQ ----------
# FAQ (idealistic.help and /help lead here): short answers, one open at a time
# your doremi.chat profile link (the account page links to it)
PROFILE_QUESTION = "What's my profile link?"
FAQ = [
    (f"What is {BRAND}?",
     f"{BRAND} is {COMPANY}, a company in Estonia. We make doremi.chat, idealistic.chat and sheer.wtf (coming soon)."),
    ("What is doremi.chat?",
     f'A way to meet people who share your interests. {NOW_LINE} The apps are the ones you already use: '
     'WhatsApp, Telegram, Messenger, Instagram and Discord. You just chat, and it finds people and groups '
     'who match. <a href="/">More about doremi.chat</a>.'),
    ("How do I use doremi.chat?",
     'Send it your email address, then click the link it emails you (or paste the link or its code), or sign in with your email at the bottom of <a href="/#chat">the chat on doremi.chat</a>. After that, write about what you love, and <code>Ihelp</code> lists every command. '
     '<a href="/#chat">See how it works, step by step</a>.'),
    ("How long does a channel's link work?",
     'When a channel opens, its link comes with it: share it anywhere, and whoever opens it can join. It works for '
     'a week, or a month when you have any plan. With Vip, it lets them in even when the channel is full.'),
    (PROFILE_QUESTION,
     'A link to share, with your doremi.chat name and an Add button anyone can open. Your interests show on it only '
     'if you turn them on. <code>Iprofile</code> in the chat gives you the link, and <code>Iprofile on</code> or '
     '<code>Iprofile off</code> shows or hides your interests. Or on <a href="/account/">your account page</a>.'),
    ("What are the plans?",
     f'doremi.chat is free, with {FREE_LIMITS}. Club\'s plans give you more. {PLANS_SOON} <a href="/idealistic.club/">See '
     f'the plans</a>.'),
    ("Does doremi.chat use AI?",
     'Yes: to match people by interest, and for <code>Ibot</code>, your bot. <a href="/idealistic.ai/">AI in '
     'our products</a> explains both.'),
    ("What happens to my messages?",
     'They are kept for 30 days, in Cloudflare, where doremi.chat runs. <a href="/#privacy">How '
     'doremi.chat treats them</a>, and the <a href="/legal/privacy_policy/">Privacy Policy</a> in full.'),
    ("How do I get help?",
     f'Email us at <a href="/idealistic.help/#contact">{SEND_EMAIL}</a>, from your own email: Contact, below, opens it in '
     f'Gmail, Outlook, Yahoo or your mail app. We always reply from '
     f'<tt>{REPLY_EMAIL}</tt>. {SUPPORT_NOTE}'),
    ("Which websites and email addresses are really ours?",
     f'<p>Only these domains belong to {BRAND}. Websites and email addresses on them are ours, and you can trust '
     f'them:</p>'
     f'<ul>{"".join(f"<li>{owned_line(d)}</li>" for d in OWNED_DOMAINS)}</ul>'
     f'<p>We also own {", ".join(RENTALS[:-1])} and {RENTALS[-1]}, and rent names on them through '
     f'<a href="/idealistic.shop/">Shop</a> (like alice.{RENTALS[0]}): what is on a rented name is its renter\'s, '
     f'not ours.</p>'
     f'<p>You write to us at <tt>{SEND_EMAIL}</tt>. doremi.chat\'s sign-in codes and email confirmations come from '
     f'<tt>{SIGNIN_EMAIL}</tt>, and our replies from <tt>{REPLY_EMAIL}</tt>, the one address that is not on our '
     f'domains. '
     f'Do not trust any other domain or address that says it is us, even one that looks almost the same '
     f'(like idealistic-help.com or idea1istic.app): it is not ours. Never enter a password or payment details there, '
     f'and let us know about it at <a href="/idealistic.help/#contact">{SEND_EMAIL}</a>.</p>'),
    (NAME_QUESTION,
     f'<p>A name you rent in <a href="/idealistic.shop/">Shop</a>, like alice.{RENTALS[0]}, leads to a link you pick. '
     f'Change it whenever you like, on <a href="/account/">your account page</a> or in doremi.chat: '
     f'<code>Iname alice.{RENTALS[0]}</code> and the link. We check it each time. It can lead to:</p>'
     f'<ul>{"".join(f"<li><b>{who}</b>: {what}" + (platform_logos(logos) if logos else "") + "</li>" for who, what, logos in NAME_LEADS)}</ul>'
     f'<p>Never to {NAME_NEVER}.</p>'
     f'<p class="muted small">The logos are their owners\' trademarks.</p>'),
    ("How do I delete my data?",
     'Follow the steps in <a href="/legal/user_data_deletion/">Data deletion</a>.'),
]

# work
# (role, what it is, how the application in the Email app starts)
# (title, what it is, the button, how the email starts): the button opens the Email app with it written
roles = [
    ("Engineers", "Build our products end to end: the websites, the backend and the apps.",
     "Apply as an engineer", "I'd like to apply as an engineer."),
    ("Email support", "Answer the people who write to us. Support is handled by humans, so clear, kind and careful writing in English matters most.",
     "Apply for email support", "I'd like to apply for email support."),
]
# ai (idealistic.ai): the AI in our products, what it does and what it reads. doremi.chat's Ibot for now;
# future products add their own section here
AI_PRODUCTS = [
    ("doremi-chat", "doremi.chat", "Ask about your own world.", [
        ("Ibot for all", "A bot, for everyone",
         "Write Ibot and a question: what to write to get a conversation going, what's happening in your channel, or "
         "what a command does. It's an AI and says so, it only talks when you write Ibot, only you see its answers, "
         "and it's never in a seat or a contact. Free, 10 a day.",
         (None, "/#chat")),
        ("Ibot for every plan", "Questions about your discoveries, channels and contacts",
         "Type Ibot and a question about your own channels, contacts and discoveries, such as “which of my "
         "channels talks most about jazz?”. Answers come in your messaging app. Every plan gets 20 a day, and Pro, the "
         "thinker, 100, answered by Gemma 4 (Google's open-source model, run by Cloudflare), for bigger "
         "questions too, such as “which of my channels fits me best, and why?”.",
         ("club", "/idealistic.club/")),
    ], [
        "It answers only about doremi.chat: your messages, discoveries, channels and contacts.",
        "Talking with people is never counted, in channels or anywhere else: only the AI's answers are.",
        "It reads at most the last 50 messages of each channel you share with the person asking. Anyone "
        "can leave theirs out with Ibot off: they show as \u201c[withheld by its author]\u201d.",
        "Write in a quiet channel and nobody answers: two or three 🤖 helpers may come and talk with you until people "
        "do, each in their own way. They read its latest 14 messages (never those of anyone with Ibot off), and leave "
        "once two people are talking. For something true to say, they look up the channel's topic on Wikipedia: only "
        "its name is sent, never anyone's messages.",
        "They also start topics of their own, a few a day, and come back to add to them, so what they say builds up. "
        "Once people talk there, it's theirs and the helpers move on; if people let it go quiet for good, the helpers' "
        "talk comes back to it.",
        f"Matching people by interest uses {EMBEDDER}, for everyone, with or without a plan. It happens in "
        "Cloudflare, where doremi.chat runs. Gemma 4 spells out each message's slang and names first, in a line "
        "that's never kept or shown.",
    ]),
]
# a field nothing else draws on: grammarly, 1password, lastpass, bitwarden, dashlane
QUIET_FIELD = (' autocomplete="off" data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"'
               ' data-1p-ignore data-lpignore="true" data-bwignore data-form-type="other"')
# the app, offered on every page (its scope is all of them), so the browser can install or open it from anywhere.
# it's all of ours, so it's called iDEALISTIC® (the manifest's long name says what's in it), its id unchanged
APP_LINK = ('    <link rel="manifest" href="/doremi.chat/manifest.webmanifest">\n'
            '    <meta name="apple-mobile-web-app-capable" content="yes">\n'
            '    <meta name="mobile-web-app-capable" content="yes">\n'
            '    <meta name="apple-mobile-web-app-title" content="iDEALISTIC®">\n')
APP_HEAD = (APP_LINK +
            '    <meta name="google" content="notranslate">\n')


def _inner(svg: str) -> str:
    return re.sub(r"^<svg[^>]*>|</svg>$", "", svg)


# icons, drawn with a line (24 by 24): one sprite on every page, each used as #i-<name>
ICONS = {**NAV_ICONS, **FOOTER_SVGS, **INSTALL_ICONS, **DOREMI_STEP_ICONS}
# the look: a circle, half filled
ICONS["look"] = '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/>'
# drawn for pages that are gone: kept out of the sprite
for _gone in ["home", "apps", "community", "giveaways", "ads", "terms_of_use", "privacy_policy",
              "user_data_deletion"]:
    del ICONS[_gone]
ICONS.update({
    # click: rings on water
    "click": '<circle cx="12" cy="12" r="2"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="10"/>',
    "clip": _inner(CLIP_SVG), "mic": _inner(MIC_SVG), "send": _inner(SEND_SVG), "bell": _inner(BELL_SVG),
    "out": _inner(OUT_SVG), "globe": _inner(WEB_GLYPH), "mail": _inner(MAIL_GLYPH),
    "sun": '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/>',
    "moon": '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    "check": '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    "lock": '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    "arrow": '<path d="M5 12h14M13 6l6 6-6 6"/>',
    "back": '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    "stop": '<rect x="7" y="7" width="10" height="10" rx="2"/>',
    # a voice message: a few bars of sound
    "voice": '<path d="M4 10.5v3M8 7.5v9M12 4.5v15M16 7.5v9M20 10.5v3"/>',
})
# idealistic.chat: a chat bubble, kept (a tick)
ICONS["keeper"] = '<path d="M4 6.5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8l-4 3.5v-3.5a2 2 0 0 1-2-2z"/><path d="m8.5 10.5 2.5 2.5 4.5-4.5"/>'
ICONS["sheer"] = '<path d="M12 3.5 4.5 7.5l7.5 4 7.5-4z"/><path d="m4.5 12 7.5 4 7.5-4"/><path d="m4.5 16.5 7.5 4 7.5-4"/>'
ICONS["argument"] = ('<path d="M3.5 6.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H9l-3.5 3v-3a2 2 0 0 1-2-2z"/>'
                     '<path d="M15.5 8.5h3a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2v3l-3.5-3h-3a2 2 0 0 1-2-2v-1"/>')
# you: your account, at the top
# bot, the helper (an AI): a friendly little robot
ICONS["bot"] = '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4.5V8"/><circle cx="12" cy="4" r="1"/><path d="M9.5 13v.2M14.5 13v.2"/><path d="M10 16.2h4"/><path d="M3.5 12.5v2M20.5 12.5v2"/>'
# the emoji beside send
ICONS["smile"] = '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.2c.9 1.3 2.1 2 3.5 2s2.6-.7 3.5-2"/><path d="M9.2 9.6v.2M14.8 9.6v.2"/>'
ICONS["refresh"] = '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>'
ICONS["user"] = '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.2-3.8 4-5.8 7.5-5.8s6.3 2 7.5 5.8"/>'
# the chat's controls: discoveries a compass, settings two sliders
ICONS["compass"] = '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>'
ICONS["tune"] = '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>'
ICONS["shop"] = '<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>'
# radio: an old set, its aerial up, a grille and a dial
# idealistic.app: is it working, a pulse
ICONS["app"] = '<path d="M3 12h4l2.5-6.5 5 13 2.5-6.5h4"/>'
ICONS["radio"] = ('<rect x="3.5" y="8.5" width="17" height="11.5" rx="2.5"/><path d="m7 8.5 10-4.5"/><circle cx="15.5" cy="14.25" r="2.75"/>'
                  '<path d="M7 11.75h3.5M7 14.25h3.5M7 16.75h3.5"/>')
# the player's own: play, pause, the next station
ICONS["play"] = '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'
# read aloud: a speaker and its sound
ICONS["listen"] = '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'
ICONS["pause"] = '<path d="M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z" fill="currentColor"/>'
ICONS["next"] = '<path d="M6 5.5v13l9-6.5z" fill="currentColor"/><path d="M18 5.5v13"/>'
ICONS["prev"] = '<path d="M18 5.5v13l-9-6.5z" fill="currentColor"/><path d="M6 5.5v13"/>'
# share, each system's own: apple's box with an arrow up, android's three dots, windows' arrow curving out of a box
ICONS["share-apple"] = ('<path d="M8.5 9.5H7.5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1"/>'
                        '<path d="M12 3.5v11M8.5 7 12 3.5 15.5 7"/>')
ICONS["share-android"] = ('<circle cx="17.5" cy="5.5" r="2.5"/><circle cx="6.5" cy="12" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/>'
                          '<path d="m8.7 10.7 6.6-3.9M8.7 13.3l6.6 3.9"/>')
ICONS["share-windows"] = ('<path d="M10 5.5H7a2.5 2.5 0 0 0-2.5 2.5v9A2.5 2.5 0 0 0 7 19.5h9a2.5 2.5 0 0 0 2.5-2.5v-2"/>'
                          '<path d="M14.5 4.5h5v5"/><path d="M19.5 4.5c-5 .5-8.5 3.5-9 9"/>')
for _i, (_icon, _, _) in enumerate(DOREMI_PRIVACY_LINES):
    ICONS[f"privacy{_i}"] = _icon
# the apps' own logos (simple icons, cc0), filled: #b-<name>
BRAND_ICONS = {}
for _slug in ["whatsapp", "telegram", "messenger", "instagram", "discord", "google", "apple"]:
    _src = (ROOT / "assets/img/brands" / f"{_slug}.svg").read_text()
    BRAND_ICONS[_slug] = "".join(f'<path d="{d}"/>' for d in re.findall(r' d="([^"]+)"', _src))
# facebook's, from the platforms' (its sign-in goes through messenger)
BRAND_ICONS["facebook"] = "".join(f'<path d="{d}"/>' for d in re.findall(r' d="([^"]+)"', (ROOT / "assets/img/platforms/facebook.svg").read_text()))
# microsoft's four squares (not in simple icons)
BRAND_ICONS["microsoft"] = '<path d="M2 2h9.5v9.5H2zM12.5 2H22v9.5h-9.5zM2 12.5h9.5V22H2zM12.5 12.5H22V22h-9.5z"/>'

# gradients: the brand's (navy, indigo, violet), each app's tile, each plan. css classes bg-<name>
GRADS = {
    "brand": ["#000080", "#4f46e5", "#9333ea"], "doremi": ["#6ef08a", "#1fb84b"],
    "club": ["#ffd66b", "#ff9500"], "sales": ["#ff9a8b", "#e5262f"], "email": ["#7cc8ff", "#2f7cf6"],
    "work": ["#a3aab5", "#4b5260"], "company": ["#6cc6ff", "#0b5cad"],
    "trademark": ["#6c8cff", "#1a3a9e"], "ai": ["#c4b5fd", "#6d28d9"],
    "doc": ["#b8bec8", "#5b6270"], "whatsapp": ["#5ef08c", "#1fae4b"], "telegram": ["#5fc6ff", "#1f8fd1"],
    "messenger": ["#33b6ff", "#a033ff"], "instagram": ["#f9a43a", "#e1306c", "#8a3ab9"],
    "discord": ["#7b84ff", "#4752e0"], "x": ["#3a3f47", "#0b0d10"], "free": ["#b8bec8", "#6e6e73"],
    "plus": ["#5cc0ff", "#1f8fd1"], "pro": ["#4f46e5", "#000080"], "vip": ["#f6c453", "#b7791f"],
    "red": ["#ff6b6b", "#c81e1e"], "mine": ["#2b6cf0", "#0a50d8"],
    "keeper": ["#5eead4", "#0d9488"], "sheer": ["#f9a8d4", "#db2777"], "argument": ["#fdba74", "#ea580c"], "shop": ["#fde047", "#ca8a04"],
    "navy": ["#26389c", "#000080", "#00002e"], "pink": ["#ff9fd0", "#e0338a"], "blue": ["#67d8ff", "#0284c7"],
    "radio": ["#fda4af", "#e11d48"], "app": ["#a5f3fc", "#0891b2"],
}
# words in a plan's colour, light and dark
INKS = {"plus": ("#126399", "#5cb8ff"), "pro": ("#000080", "#96a9ff"), "vip": ("#835512", "#f0b44c"),
        "red": ("#b81b1b", "#ff8b8b"), "free": ("#5d5d61", "#ababb0"), "la": ("#835512", "#f0b44c"),
        "si": ("#b81b1b", "#ff8b8b"), "seat": ("#000080", "#96a9ff"), "green": ("#166e2f", "#4ade80"),
        "navy": ("#000080", "#a5b4fc"), "pink": ("#b61655", "#ff9fd0"), "blue": ("#026297", "#67d8ff")}
# the looks that are always dark, whatever the device says: a plan's dark colour
DARK_LOOKS = [("data-retro", l) for l in ("android4", "blackberry", "winphone", "windows8")] + [("data-era", l) for l in ("xbox", "lgtv", "googletv", "tizen")]
# grey windows (95, 98, the older macs): the light ones aren't deep enough on them
GREY_LOOKS = [("data-retro", l) for l in ("windows95", "windows98", "mac9", "mac10", "macaqua")]
DEEP_INKS = {"plus": "#0a5d94", "vip": "#7a4f00", "la": "#7a4f00", "red": "#a11616", "si": "#a11616", "free": "#48484c", "pink": "#9c1048", "blue": "#035487"}
# a blue all over (playstation, symbian): no plan's colour reads on it, its words in the page's own
BLUE_LOOKS = [("data-era", "playstation"), ("data-retro", "symbian")]
# white words on a plan's colour (its note, picked): the deeper half of it, so they read
NOTE_GRADS = {"plus": ["#187ab3", "#1a6fa8"], "vip": ["#9f6719", "#8f5c12"], "red": ["#d63636", "#b01a1a"], "pink": ["#d1317c", "#b0175a"], "blue": ["#067bba", "#0369a1"]}

# the gaps between things, in pixels: gap() picks the closest
SPACES = (8, 10, 12, 16, 20, 24, 32)
FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
MONO_FONT = '"SF Mono", Menlo, Consolas, "Liberation Mono", monospace'


def gradient(stops, way="180deg"):
    return f"background: {stops[-1]}; background: linear-gradient({way}, {', '.join(stops)});"


# the corners, everywhere: small things (codes, keys, tags) 8, fields, pictures and the places' buttons 12, cards,
# bubbles and panels 20, the big frames (the chat, its message box, the pond) 28. pills and circles round all the way
R_S, R_M, R_L, R_XL = 8, 12, 20, 28

CSS = f"""/* idealistic.company: everything here works in internet explorer 11 too. no variables, no grid, no clamp.
   one theme, grey, between white and black: fifty shades of it, and every grey here is one of them */
html, body {{ margin: 0; padding: 0; }}
/* no browser extras on our controls: no zoom on a double tap, no long-press menu or tap flash, no
   bigger text in landscape (old browsers skip all of it) */
html {{ text-size-adjust: 100%; }}
button, .btn, .round, .chip, .nav, svg {{ touch-action: manipulation; user-select: none; }}
article, aside, details, footer, header, hgroup, main, nav, section, summary {{ display: block; }}
[hidden] {{ display: none !important; }}
/* a word longer than its line (an email address on a phone) breaks instead of running off */
body {{ background: #dbdbdb; color: #0a0a0a; font-family: {FONT}; font-size: 16px; line-height: 1.5; word-wrap: break-word; }}
a {{ color: #2b3bd9; }}
img {{ border: 0; max-width: 100%; }}
h1, h2, h3, h4, p, ul, ol, dl {{ margin: 0 0 12px; }}
code, tt, kbd {{ font-family: {MONO_FONT}; }}
button, input, select, textarea {{ font-family: inherit; }}

/* the page: all of the screen, more air on bigger ones */
.page {{ padding: 0 16px 32px; }}
@media (min-width: 700px) {{ .page {{ padding: 0 28px 40px; }} }}
@media (min-width: 1100px) {{ .page {{ padding: 0 48px 48px; }} }}
.sprite {{ position: absolute; width: 0; height: 0; overflow: hidden; }}
/* each device's ways around (system.css shows them): never here */
.sys-side, .sys-tabs, .sys-window, .sys-home {{ display: none; }}
/* the places the tab bar has no room for, in the bell (system.css shows them on phones): never here */
.bell-places, .bell-places .note.in-dock {{ display: none; }}
.look-only {{ display: none; }}
html[data-looks] .look-only {{ display: block; }}
html[data-looks] .top .ends #looks {{ display: inline-block; }}
/* not on phones: too much beside the bell. the look is picked in your account there */
html[data-looks][data-form="phone"] .top .ends #looks {{ display: none; }}
@media (max-width: 600px) {{ html[data-looks] .top .ends #looks {{ display: none; }} }}
.look-panel {{ max-height: 480px; overflow-y: auto; }}
/* the qr code to open it on a phone: only where there's another screen to point at it */
.qr-open {{ display: flex; align-items: center; margin: 18px 0 0; }}
.qr-open .qr {{ display: block; flex: none; width: 132px; height: 132px; margin: 0 16px 0 0; border-radius: 8px; }}
html[data-form="phone"] .qr-open, html[data-form="tablet"] .qr-open {{ display: none; }}
.look-group {{ display: block; margin: 14px 0 2px; font-size: 13px; font-weight: 700; color: #343434; }}
.look-fold > summary {{ cursor: pointer; }}
.look-row.look-off {{ opacity: 0.45; }}
.hero .h-title {{ font-weight: inherit; }}
.about-row {{ margin: 24px 0 0; }}
.row-link {{ display: block; padding: 14px 16px; border-radius: 14px; background: #f2f2f2; color: #1f1f1f; text-decoration: none; }}
.row-link svg {{ width: 20px; height: 20px; margin: 0 10px 0 0; vertical-align: -4px; }}
.look-row {{ display: block; padding: 10px 0; border-top: 1px solid #c6c6c6; cursor: pointer; }}
.look-row:first-child {{ border-top: 0; }}
.look-row input {{ margin: 0 10px 0 0; vertical-align: top; }}
.look-name {{ display: inline-block; vertical-align: top; }}
.look-says {{ display: block; }}
.calm * {{ animation: none !important; transition: none !important; }}

/* the top: the places, then your account. our name is in each page's introduction (by iDEALISTIC®) */
.top {{ display: flex; align-items: center; justify-content: space-between; padding: 16px 0 8px; }}
.top .ends {{ flex: none; white-space: nowrap; }}
.top .ends .round {{ margin-left: 6px; }}
/* the bell, beside your account: what's new counted in a round badge on the bell's corner, the way phones show it on
   an app, and its notes under the header when tapped */
.top {{ position: relative; }}
.top .ends #bell .bell-glyph {{ position: relative; display: block; width: 24px; height: 24px; margin: 5px auto; }}
.top .ends #bell .bell-glyph svg {{ margin: 0; }}
.bell-count {{ position: absolute; top: -8px; left: 13px; min-width: 20px; height: 20px; padding: 0 5px; box-sizing: border-box; border: 2px solid #dbdbdb; border-radius: 999px; background: #e5262f; color: #ffffff; font-size: 11px; font-weight: 700; line-height: 16px; text-align: center; }}
.bell-panel {{ position: absolute; top: 100%; right: 0; z-index: 20; width: 300px; margin-top: 0; padding: 12px; border-radius: {R_L}px; background: #dbdbdb; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18); white-space: normal; text-align: left; }}
.bell-panel .note {{ display: flex; align-items: center; margin: 4px 0 0; }}
.bell-panel .note a {{ flex: 1 1 auto; display: flex; align-items: center; min-width: 0; padding: 6px 8px; border-radius: {R_M}px; color: #0a0a0a; text-decoration: none; line-height: 1.3; }}
.bell-panel .note a:hover, .bell-panel .note a:focus {{ background: #d0d0d0; }}
.note-icon {{ flex: none; width: 32px; height: 32px; margin-right: 10px; border-radius: 50%; background: #d0d0d0; text-align: center; }}
.note-icon .i {{ margin-top: 7px; vertical-align: top; }}
.note-x {{ flex: none; width: 32px; height: 32px; margin: 0 0 0 4px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: #4a4a4a; font-size: 20px; line-height: 32px; cursor: pointer; }}
.note-x:hover, .note-x:focus {{ background: #d0d0d0; }}
#bell-none {{ margin: 8px 0 0; }}
/* signed in, a dot on the bell says how this browser's notifications are: green on, red off, yellow a problem */
.bell-state {{ position: absolute; right: -5px; bottom: -3px; width: 10px; height: 10px; box-sizing: border-box; border: 2px solid #dbdbdb; border-radius: 50%; }}
.bell-state.on {{ background: #1a7f37; }}
.bell-state.off {{ background: #c81e1e; }}
.bell-state.warn {{ background: #d4a20c; }}
/* leaving for another of our pages: everything fades to the page's gray, but what you clicked (site.js) */
#veil {{ position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 900; background: #dbdbdb; opacity: 0; pointer-events: none; transition: opacity 1.6s ease; }}
.leaving #veil, .waiting #veil {{ opacity: 0.9; }}
/* what just came in (signed in, a new step of the tutorial, a message) comes softly, not all at once (chat.js) */
@keyframes appear {{ 0% {{ opacity: 0; transform: translateY(6px); }} 100% {{ opacity: 1; transform: translateY(0); }} }}
.appear {{ animation: appear 0.6s ease; }}
/* meanwhile everything else holds still */
.leaving *, .waiting * {{ animation-play-state: paused !important; }}
.chosen-up {{ z-index: 901 !important; }}
/* arriving from one of our links: the page stays in that gray until it's all there, then comes in slowly (site.js) */
.arriving body:after {{ content: ""; position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 900; background: #dbdbdb; opacity: 0.9; pointer-events: none; transition: opacity 1.2s ease; }}
.arriving.arrived body:after {{ opacity: 0; }}
/* back from sheer.wtf: dark, the stars still rushing over it (site.js), until the page is all there */
html.from-space {{ background: #03040a; }}
.from-space body {{ visibility: hidden; }}
.calm body:after {{ transition: none; }}
/* a tap anywhere on the bell is the bell's */
#bell * {{ pointer-events: none; }}
#bell-me {{ margin: 0 0 12px; padding: 0 0 12px; border-bottom: 1px solid #c6c6c6; }}
#bell-me p {{ margin: 2px 0 8px; }}
#bell-status {{ margin: 8px 0 0; }}
#bell-status:empty {{ display: none; }}
/* your account: a circle as tall as the places beside it (34 in one row of words, 51 as cells, 59 on the smallest
   phones, where every cell has room for two lines) */
.top .ends .round {{ width: 34px; height: 34px; }}
.top .ends .round svg {{ width: 24px; height: 24px; margin: 5px auto; }}
/* the bell and your account: no circle around them, alive instead. the bell rings now and then while it has news,
   and when you point at it; the person breathes, and nods when you point at it; signed in, its dot breathes too.
   pressed, they give a little. nothing moves for anyone who asked for less motion (.calm) */
.top .ends .round, .chat-page .top .ends .round {{ background: transparent; box-shadow: none; color: #1f1f1f; }}
.top .ends .round:hover, .top .ends .round:focus {{ color: #4f46e5; }}
.top .ends .round.on {{ background: transparent; color: #4f46e5; }}
.top .ends .round svg {{ transition: transform 0.15s ease; }}
.top .ends .round:active svg {{ transform: scale(0.86); }}
@keyframes ring {{ 0% {{ transform: rotate(0); }} 5% {{ transform: rotate(16deg); }} 10% {{ transform: rotate(-14deg); }} 15% {{ transform: rotate(10deg); }} 20% {{ transform: rotate(-6deg); }} 25% {{ transform: rotate(2deg); }} 30%, 100% {{ transform: rotate(0); }} }}
@keyframes breathe {{ 0%, 100% {{ transform: scale(1); }} 50% {{ transform: scale(1.07); }} }}
@keyframes nod {{ 0%, 100% {{ transform: translateY(0); }} 30% {{ transform: translateY(-3px); }} 60% {{ transform: translateY(1px); }} }}
@keyframes pulse {{ 0% {{ box-shadow: 0 0 0 0 rgba(26, 127, 55, 0.5); }} 70% {{ box-shadow: 0 0 0 7px rgba(26, 127, 55, 0); }} 100% {{ box-shadow: 0 0 0 0 rgba(26, 127, 55, 0); }} }}
#bell .bell-glyph svg {{ transform-origin: 50% 3px; }}
#bell.news .bell-glyph svg {{ animation: ring 5s ease-in-out 1s infinite; }}
#bell:hover .bell-glyph svg {{ animation: ring 3s ease-in-out 1; }}
#you svg {{ animation: breathe 4s ease-in-out infinite; }}
#you:hover svg {{ animation: nod 0.6s ease-in-out 1; }}
/* signed in: a dot on the person (site.js) */
#you {{ position: relative; }}
#you.in:after {{ content: ""; position: absolute; top: 50%; left: 50%; width: 9px; height: 9px; margin: -15px 0 0 5px; border-radius: 50%; background: #1a7f37; border: 2px solid #dbdbdb; animation: pulse 2.4s ease-out infinite; }}
/* ...yellow or red when the account needs a look: strikes, or a day it's deleted (the account page says why) */
#you.in.warn:after {{ background: #d4a20c; }}
#you.in.bad:after {{ background: #c81e1e; }}
/* the account page: why the dot isn't green, first thing */
.standing {{ border-left: 4px solid #d4a20c; }}
.standing.bad {{ border-left-color: #c81e1e; }}
/* the account page's clock: what an account without an email has left */
/* the account page: a name you rent, its addresses, and what you can ask for under them */
.name-row {{ margin: 0 0 12px; padding: 12px 14px; border-radius: {R_M}px; background: #dbdbdb; }}
.name-row .title {{ margin: 0 0 2px; font-size: 17px; }}
.name-row .name-end {{ margin: 8px -2px -3px; }}
/* ...where it leads, and the link to change it (account.js) */
.name-row .name-leads {{ margin: 8px 0 6px; font-weight: 600; }}
.name-row .lead-form {{ margin: 0; }}
.name-row .lead-form .field {{ background: #f2f2f2; }}
.you-clock {{ font-size: 44px; line-height: 52px; font-weight: 800; letter-spacing: 2px; color: #c81e1e; }}
#you-page .row .field {{ margin-bottom: 8px; }}
/* signing in and keeping it: the form ends the card, its status (once there is one) just under it */
#you-sign, #you-keep {{ margin-bottom: 0; }}
#you-sign-status:not(:empty), #you-keep-status:not(:empty) {{ margin: 8px 0 0; }}
.nav {{ flex: 1 1 auto; padding: 0 8px 0 0; }}
/* the places in their groups (general, for users, for owners and admins), each named in small letters */
.nav-group {{ margin: 0 6px 0 10px; font-size: 11px; font-weight: 600; color: #6e6e73; }}
.nav-set:first-child .nav-group {{ margin-left: 0; }}
/* narrower than one row of words: the places become cells, each an icon with its name under it (all five across
   from 700px, three and two on phones), help, the bell and your account beside them */
@media (max-width: 1439px) {{
  .top {{ align-items: flex-start; }}
  .nav {{ display: flex; flex-wrap: wrap; }}
  .top .nav .btn {{ display: block; box-sizing: border-box; width: 19%; margin: 0 0.5% 6px; padding: 8px 2px 7px; border-radius: {R_M}px; box-shadow: none; white-space: normal; text-align: center; }}
  .top .nav .btn .i {{ display: block; margin: 0 auto 4px; }}
  .nav .nav-word {{ display: block; font-size: 12px; line-height: 14px; font-weight: 600; word-wrap: break-word; }}
  .top .nav .btn {{ height: 51px; }}
  /* side by side, each as wide as its places: its name above, its cells across */
  .nav-set {{ display: flex; flex-wrap: wrap; align-content: flex-start; }}
  .nav-n5 {{ flex: 5 1 0%; }}
  .nav-n4 {{ flex: 4 1 0%; }}
  .nav-n3 {{ flex: 3 1 0%; }}
  .nav-n2 {{ flex: 2 1 0%; }}
  .nav-n1 {{ flex: 1 1 0%; }}
  .nav-group, .nav-set:first-child .nav-group {{ display: block; width: 100%; margin: 0 0 3px 2%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }}
  .top .nav .nav-n4 .btn {{ width: 24%; }}
  .top .nav .nav-n3 .btn {{ width: 32.33%; }}
  .top .nav .nav-n2 .btn {{ width: 49%; }}
  .top .nav .nav-n1 .btn {{ width: 98%; }}
  .top .ends .round {{ width: 51px; height: 51px; }}
  .top .ends .round svg {{ margin: 13px auto; }}
  .top .ends #bell .bell-glyph {{ margin: 13px auto; }}
}}
@media (max-width: 699px) {{
  .top {{ display: block; position: relative; }}
  .top .ends {{ position: absolute; top: 16px; right: 0; }}
  .nav {{ padding: 0 59px 0 0; }}
  /* one group under the other: four, then two, then one as wide as one of two */
  .nav-set {{ -ms-flex: none; flex: none; width: 100%; margin: 0 0 2px; }}
  .top .nav .nav-n1 .btn {{ width: 49%; }}
  /* one above the other, the three as tall as the two rows of places (inline blocks, so each icon's margins stay
     inside its circle) */
  .top .ends {{ width: 51px; white-space: normal; font-size: 0; line-height: 0; }}
  .top .ends .round {{ display: inline-block; vertical-align: top; height: 34px; margin: 0 0 3px; }}
  .top .ends .round svg, .top .ends #bell .bell-glyph {{ margin: 5px auto; }}
  /* the notes open below the places, as wide as the page */
  .bell-panel {{ left: 0; right: 0; width: auto; }}
}}
/* narrower phones: smaller words (11 at the least), so each place's name stays on one line; under 384 wide that
   can't be, so every cell has room for two, and the circles beside them are as tall */
@media (max-width: 419px) {{ .nav .nav-word {{ font-size: 11px; line-height: 13px; }} }}
@media (max-width: 383px) {{
  .top .nav .btn {{ height: 63px; padding: 8px 1px 7px; }}
  .nav {{ padding-right: 71px; }}
  .top .ends {{ width: 63px; }}
  .top .ends .round {{ width: 63px; height: 42px; margin-left: 0; }}
  .top .ends .round svg, .top .ends #bell .bell-glyph {{ margin: 9px auto; }}
}}

/* icons */
.i {{ width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; vertical-align: -4px; }}
.b {{ fill: currentColor; stroke: none; }}

/* buttons: pills */
.btn {{ display: inline-block; border: 0; border-radius: 999px; padding: 12px 22px; margin: 3px 2px; font-size: 16px; font-weight: 600; line-height: 20px; text-decoration: none; white-space: nowrap; vertical-align: middle; cursor: pointer; color: #ffffff; {gradient(GRADS["brand"], "135deg")} box-shadow: 0 6px 18px rgba(79, 70, 229, 0.28); transition: transform 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease; }}
/* never wider than its box: in a card, a long one wraps */
.btn {{ max-width: 100%; box-sizing: border-box; }}
.card .btn {{ white-space: normal; }}
.btn:hover {{ transform: translateY(-1px); box-shadow: 0 10px 24px rgba(79, 70, 229, 0.32); }}
.btn .i {{ margin: 0 8px 0 -2px; }}
.btn.s {{ padding: 7px 14px; font-size: 14px; }}
.btn.l {{ padding: 15px 28px; font-size: 18px; }}
a.btn, a.btn:visited {{ color: #ffffff; }}
.btn.soft, a.btn.soft {{ background: #d0d0d0; color: #0a0a0a; box-shadow: none; }}
.btn.soft:hover {{ background: #c6c6c6; transform: none; }}
/* in a card (the same gray as a soft button) a soft button stands out the way a plain one does */
.card .btn.soft, .card a.btn.soft {{ background: #dbdbdb; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12); }}
.card .btn.soft:hover {{ background: #e3e3e3; }}
.btn.plain, a.btn.plain {{ background: #dbdbdb; color: #0a0a0a; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12); }}
.round {{ display: inline-block; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 50%; vertical-align: middle; cursor: pointer; background: #d0d0d0; color: #0a0a0a; transition: background-color 0.15s ease; }}
.round svg {{ display: block; width: 20px; height: 20px; margin: 10px auto; }}
.round.plain {{ background: #dbdbdb; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12); }}
.round.solid, .round.on {{ color: #ffffff; {gradient(GRADS["brand"], "135deg")} }}
/* share: small and quiet, the word here (each look draws its own glyph instead: system.css, retro.css) */
.share-part {{ display: inline-block; margin: 0; padding: 4px 10px; border: 0; border-radius: 999px; background: transparent; font: inherit; font-size: 13px; font-weight: 600; line-height: 18px; color: #2b3bd9; cursor: pointer; vertical-align: middle; }}
.share-part:hover, .share-part:focus {{ background: #c4c4cc; }}
.share-part .i {{ display: none; pointer-events: none; }}
.share-part.corner {{ position: relative; z-index: 1; float: right; margin: -8px -12px 4px 8px; }}
/* a card with its buttons at the end is a column, where nothing floats: the share sits in the corner all the same, the
   next line starting beside it */
.card.ends > .share-part.corner {{ -ms-flex-item-align: end; align-self: flex-end; margin: -8px -12px -22px 8px; }}
.section > .share-part {{ float: right; margin: -4px 0 0 8px; }}
.hero .share-part {{ margin-left: -10px; }}
/* on the radio's player: in its own colours */
.tuner .share-part {{ color: inherit; }}
.tuner .share-part:hover, .tuner .share-part:focus {{ background: transparent; text-decoration: underline; }}
/* "link copied", for a moment, where there's no share sheet */
.share-note {{ position: fixed; z-index: 960; left: 50%; bottom: 120px; width: 220px; margin-left: -110px; padding: 10px 0; border-radius: 999px; background: #1d1d1f; color: #ffffff; font-size: 14px; font-weight: 600; line-height: 20px; text-align: center; opacity: 0; pointer-events: none; transition: opacity 0.2s ease; }}
.share-note.on {{ opacity: 1; }}
/* the part a link leads to (#id), lit up for a moment */
.shared-here {{ animation: shared 2.6s ease-out 1; }}
.calm .shared-here {{ box-shadow: 0 0 0 4px rgba(79, 70, 229, 0.55); }}
@keyframes shared {{ 0%, 35% {{ box-shadow: 0 0 0 4px rgba(79, 70, 229, 0.6); }} 100% {{ box-shadow: 0 0 0 4px rgba(79, 70, 229, 0); }} }}
.chip {{ display: inline-block; border: 0; border-radius: 999px; padding: 7px 13px; margin: 3px 2px; font-size: 14px; line-height: 20px; white-space: nowrap; text-decoration: none; cursor: pointer; background: #d0d0d0; color: #0a0a0a; }}
.chip code, .btn code, .forms code {{ display: inline; padding: 0; margin: 0; border: 0; background: transparent; color: inherit; font-size: inherit; line-height: inherit; }}
.chip code {{ font-weight: 700; }}
.chip .about {{ color: #343434; margin-left: 6px; }}
.chip.on {{ color: #ffffff; {gradient(GRADS["brand"], "135deg")} }}
.chip.on .about {{ color: #e0e0ff; }}
.more {{ display: inline-block; width: 18px; height: 18px; padding: 0; margin: 0 0 0 4px; border: 0; border-radius: 50%; background: #d0d0d0; color: #343434; font-size: 11px; font-weight: 700; line-height: 18px; text-align: center; vertical-align: 1px; cursor: pointer; }}
.more-text {{ display: block; margin-top: 4px; font-size: 13px; color: #343434; }}

/* app tiles */
.tile {{ display: inline-block; vertical-align: middle; border-radius: 23%; color: #ffffff; text-align: center; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12); }}
.tile svg {{ display: block; width: 60%; height: 60%; margin: 20%; }}
.tile .letter {{ display: block; font-weight: 800; }}
""" + "".join(f".tile-{n} {{ width: {n}px; height: {n}px; }} .tile-{n} .letter {{ font-size: {round(n * 0.5)}px; line-height: {n}px; }}\n"
              for n in (28, 32, 40, 48, 52, 56, 64, 88)) + f""".tile-28 {{ border-radius: {R_S}px; box-shadow: none; }}
""" + "".join(f".bg-{k} {{ {gradient(v, '45deg' if k in ('instagram', 'messenger') else '135deg' if k == 'brand' else '180deg')} }}\n" for k, v in GRADS.items()) \
    + "".join(f".ink-{k} {{ color: {a}; }}\n" for k, (a, b) in INKS.items()) \
    + "".join(f".plan-note.bg-{k}, .badge.on.bg-{k}, .btn.bg-{k} {{ {gradient(v)} }}\n" for k, v in NOTE_GRADS.items()) \
    + "".join(f"{', '.join(f'html[{at}={chr(34)}{o}{chr(34)}] .ink-{k}' for at, o in DARK_LOOKS)} {{ color: {b}; }}\n" for k, (a, b) in INKS.items()) \
    + "".join(f"{', '.join(f'html[{at}={chr(34)}{o}{chr(34)}] .ink-{k}' for at, o in GREY_LOOKS)} {{ color: {c}; }}\n" for k, c in DEEP_INKS.items()) \
    + f"{', '.join(f'html[{at}={chr(34)}{o}{chr(34)}] [class*={chr(34)}ink-{chr(34)}]' for at, o in BLUE_LOOKS)} {{ color: inherit; }}\n" \
    + f"{', '.join(f'html[{at}={chr(34)}{o}{chr(34)}] {x}' for at, o in DARK_LOOKS for x in ('.ticks li.con-row', '.ticks li.same-row', '.status-state', '.msg .meta'))} {{ color: #b0b0b0; }}\n" \
    + f"{', '.join(f'html[{at}={chr(34)}{o}{chr(34)}] .status-state.up' for at, o in DARK_LOOKS)} {{ color: #4ade80; }}\n" \
    + f"{', '.join(f'html[{at}={chr(34)}{o}{chr(34)}] .status-state.warn' for at, o in DARK_LOOKS)} {{ color: #fbbf24; }}\n" + f"""
/* words */
.label {{ display: block; margin: 0 0 6px; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #000080; }}
.label.muted {{ color: #343434; }}
.muted {{ color: #343434; }}
.small {{ font-size: 13px; }}
.tiny {{ font-size: 11px; }}
.big {{ font-size: 18px; }}
.title {{ display: block; margin: 0 0 8px; font-size: 21px; font-weight: 700; line-height: 1.25; letter-spacing: -0.3px; }}
.title a {{ text-decoration: none; }}
.lead {{ max-width: 720px; margin: 0 0 12px; font-size: 19px; line-height: 1.45; color: #343434; }}
@media (min-width: 1100px) {{ .lead {{ font-size: 22px; }} }}
.display {{ margin: 8px 0 14px; font-size: 44px; line-height: 1.04; letter-spacing: -1.5px; font-weight: 800; }}
.display .accent {{ color: #4f46e5; }}
@media (min-width: 700px) {{ .display {{ font-size: 64px; letter-spacing: -2.5px; }} }}
@media (min-width: 1100px) {{ .display {{ font-size: 88px; letter-spacing: -3.5px; }} }}
@media (min-width: 1500px) {{ .display {{ font-size: 104px; }} }}
.hero {{ padding: 40px 0 8px; }}
.by {{ display: inline-block; margin: 0 0 10px; font-size: 15px; color: #343434; text-decoration: none; }}
.by b {{ font-weight: 800; letter-spacing: -0.3px; color: #000080; }}
.hero .by + .label {{ display: block; }}
.who .by {{ margin: 0 0 0 6px; font-size: 13px; }}
.center {{ text-align: center; }}
.center .lead {{ margin-left: auto; margin-right: auto; }}
.section {{ padding-top: 56px; }}
.section h2 {{ margin: 0 0 18px; font-size: 28px; line-height: 1.15; letter-spacing: -0.6px; font-weight: 800; }}
@media (min-width: 1100px) {{ .section h2 {{ font-size: 36px; }} }}
.section .intro {{ max-width: 760px; margin: -6px 0 22px; font-size: 18px; color: #343434; }}
.group {{ margin: 28px 0 12px; font-size: 20px; color: #343434; }}
.prose {{ max-width: 760px; }}
.prose.wide {{ max-width: 900px; }}
.story p {{ font-size: 18px; line-height: 1.6; }}
kbd {{ display: inline-block; padding: 0 6px; border-radius: {R_S}px; background: #d0d0d0; font-size: 11px; line-height: 18px; }}
/* keys to press: only where there are keys. a touch screen with no mouse or trackpad (phones, most tablets) has none */
@media (hover: none) and (pointer: coarse) {{ .keys {{ display: none; }} }}
tt {{ font-size: 0.95em; }}
""" + "".join(f".sp-{n} {{ height: {n}px; }}\n" for n in SPACES) + f"""
/* surfaces */
.card {{ box-sizing: border-box; background: #d0d0d0; border-radius: {R_L}px; padding: 24px; }}
@media (min-width: 1100px) {{ .card {{ padding: 28px; }} }}
.card.raised {{ background: #d0d0d0; border-radius: {R_L}px; }}
.card.plain {{ background: #dbdbdb; border-radius: {R_L}px; padding: 12px 16px; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06); }}
/* a box is as far from its words at the foot as at the top: what's last in it adds no space of its own */
.card > :last-child, .card > :last-child > :last-child, .card > :last-child > :last-child > :last-child,
.bubble > :last-child, .bubble > :last-child > :last-child, .link-row :last-child {{ margin-bottom: 0; }}
.card > .grid:last-child, .card > :last-child > .grid:last-child {{ margin-bottom: -10px; }}
.ticks li:last-child {{ padding-bottom: 0; }}
/* a line that says nothing yet (a status) takes no room */
p:empty {{ margin: 0; }}
/* the buttons a card ends with: at its foot, in a row of cards each at the same height */
.card.ends {{ display: flex; flex-direction: column; }}
.card.ends > .card-body {{ flex: 1 0 auto; }}
.card-end {{ flex: none; margin: 16px -2px -3px; }}
/* a button has no air above its words the way a line of text does: a little more under it, so the card looks the
   same at its top and its foot */
.card.ends {{ padding-bottom: 28px; }}
@media (min-width: 1100px) {{ .card.ends {{ padding-bottom: 32px; }} }}
.bubble .release:last-child {{ margin-bottom: -3px; }}

/* columns: as many as the screen holds. in rows (each card as tall as its neighbours), or like a newspaper */
.grid {{ display: flex; flex-wrap: wrap; margin: -10px; }}
.grid > .cell {{ box-sizing: border-box; width: 100%; padding: 10px; display: flex; }}
.grid > .cell > * {{ flex: 1 1 auto; max-width: 100%; }}
.g6 > .cell {{ width: 33.333%; }}
@media (min-width: 700px) {{ .g2 > .cell, .g3 > .cell, .g4 > .cell {{ width: 50%; }} }}
@media (min-width: 1100px) {{ .g3 > .cell {{ width: 33.333%; }} .g6 > .cell {{ width: 16.666%; }} }}
@media (min-width: 1300px) {{ .g4 > .cell {{ width: 25%; }} }}
/* four in one row; two by two when that's too tight; one by one on phones */
@media (min-width: 560px) {{ .g4w > .cell {{ width: 50%; }} }}
@media (min-width: 1100px) {{ .g4w > .cell {{ width: 25%; }} }}
.columns {{ column-width: 330px; column-gap: 20px; }}
.columns.narrow {{ column-width: 240px; }}
.columns.wide {{ column-width: 460px; }}
.columns > * {{ display: block; width: 100%; box-sizing: border-box; margin: 0 0 20px; break-inside: avoid; page-break-inside: avoid; }}
.columns.narrow > * {{ margin: 0 0 6px; }}

/* the footer: plain, small, serious, in its grey box */
.foot {{ margin-top: 56px; font-size: 13px; line-height: 1.6; color: #343434; }}
.foot p {{ margin: 0 0 4px; max-width: 900px; }}
.foot a {{ color: #0a0a0a; text-decoration: none; }}
.foot a:hover {{ text-decoration: underline; }}
.foot-links {{ margin: 0 0 10px; font-weight: 600; }}
.foot-links a {{ white-space: nowrap; }}
/* narrower: two lists side by side, a link a line */
.foot-list {{ display: inline-block; box-sizing: border-box; width: 50%; margin: 0; padding: 0 12px 0 0; list-style: none; vertical-align: top; }}
.foot-list li {{ margin: 0 0 4px; }}
/* where they fit, one row, a dot between each */
@media (min-width: 1000px) {{
  .foot-list {{ display: inline; width: auto; padding: 0; }}
  .foot-list li {{ display: inline; margin: 0; }}
  .foot-list li:before {{ content: "\\00b7"; margin: 0 8px; color: #b0b0b5; }}
  .foot-list:first-child li:first-child:before {{ content: none; margin: 0; }}
}}
.foot .sep {{ margin: 0 6px; color: #b0b0b5; }}
/* the footer's box: a shade apart from the page's other boxes */
.foot .card {{ background: #cbcbcb; }}
/* the memorial: in its own colour, a little bigger, so no one misses it */

/* forms */
.row {{ margin: 0 0 18px; }}
.field {{ display: block; width: 100%; box-sizing: border-box; padding: 12px 14px; border: 1px solid #bbbbbb; border-radius: {R_M}px; background: #dbdbdb; color: #0a0a0a; font-size: 16px; line-height: 1.4; transition: border-color 0.15s ease, box-shadow 0.15s ease; }}
.field:focus {{ outline: 0; border-color: #4f46e5; box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.18); }}
textarea.field {{ min-height: 200px; resize: vertical; }}
.fixed {{ font-weight: 600; }}
.fixed .i {{ color: #343434; margin-left: 4px; }}
.error {{ color: #d70015; font-weight: 600; }}

/* lists with ticks */
.ticks {{ list-style: none; padding: 0; margin: 16px 0; }}
.ticks li {{ position: relative; padding: 0 0 10px 32px; }}
.ticks .tick {{ position: absolute; left: 0; top: 1px; width: 20px; height: 20px; border-radius: 50%; color: #ffffff; }}
.ticks .tick svg {{ display: block; width: 12px; height: 12px; margin: 4px; stroke-width: 3; }}
/* a plan's character: what it's good at in green, what it gives up in red, what stays as free in gray */
.ticks .tick.pro {{ background: #1a7f37; }}
.ticks .tick.con {{ background: #c81e1e; }}
.ticks .tick.same {{ background: #8d8d8d; }}
.ticks .tick.con, .ticks .tick.same {{ font-size: 16px; font-weight: 700; line-height: 20px; text-align: center; }}
.ticks li.con-row, .ticks li.same-row {{ color: #343434; }}
.ticks .tile {{ position: absolute; left: 0; top: 0; }}
.ticks.tiles li {{ padding-left: 40px; min-height: 28px; }}

/* club */
.price {{ font-size: 46px; font-weight: 800; letter-spacing: -1.5px; line-height: 1.1; }}
.plan-name a {{ text-decoration: none; }}
.plan-name {{ display: block; margin: 12px 0 4px; font-size: 26px; font-weight: 800; letter-spacing: -0.5px; }}
/* a coloured badge (on) keeps its colour: bg-<name> */
.badge {{ display: inline-block; padding: 3px 10px; border-radius: 999px; color: #0a0a0a; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; line-height: 18px; text-transform: uppercase; vertical-align: middle; }}
.badge:not(.on) {{ background: #d0d0d0; }}
.badge.on {{ color: #ffffff; }}
.bars {{ width: 100%; border-collapse: collapse; }}
.bars td {{ padding: 4px 0; font-size: 13px; font-weight: 700; }}
.bars tr:last-child td {{ padding-bottom: 0; }}
.bars .name {{ width: 44px; }}
.bars .value {{ width: 56px; text-align: right; }}
.bar {{ height: 10px; border-radius: 999px; background: #d0d0d0; overflow: hidden; }}
.bar span {{ display: block; height: 10px; border-radius: 999px; }}
/* navy's bar, lighter on black so it shows */

/* faq and legal */
details summary {{ cursor: pointer; font-size: 18px; font-weight: 700; outline: 0; }}
details[open] summary {{ margin-bottom: 10px; }}
.facts td {{ padding: 0 24px 14px 0; vertical-align: top; }}

/* doremi.chat: the story, the commands */
.tabs {{ text-align: center; padding: 14px 0 0; margin-bottom: 24px; }}
.hero-art {{ padding: 8px 0 18px; }}
.note {{ display: flex; align-items: flex-start; margin: 0 0 8px; }}
.note .tile {{ margin-right: 10px; flex: none; }}
/* the chat's tutorial: a bot message for each step, its examples under it; back and next under the chat */
.tour {{ display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; padding: 8px 8px 8px 14px; margin: 0 0 10px; border-radius: {R_L}px; background: #dbdbdb; }}
.tour #tour-at {{ flex: 1 1 auto; margin: 4px 12px 4px 0; font-weight: 600; }}
.tour-buttons {{ flex: 0 1 auto; text-align: right; }}
@media (max-width: 699px) {{ .tour-buttons {{ flex: 1 1 100%; text-align: center; }} }}
/* on a computer the buttons never move: a long step title is cut short (…) instead of pushing them about */
@media (min-width: 700px) {{
  .tour {{ flex-wrap: nowrap; }}
  .tour #tour-at {{ flex: 1 1 0%; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }}
  .tour-buttons {{ flex: none; white-space: nowrap; }}
}}
/* the pages: a numbered button each, as big as skip and next, beside them. the step you're on is filled, any one
   tapped goes there */
.tour-pages {{ display: inline-block; }}
.tour .page-num {{ min-width: 36px; margin: 3px 1px; padding-left: 0; padding-right: 0; text-align: center; }}
#tour-next {{ min-width: 104px; }}
.tour .page-num.on {{ color: #ffffff; {gradient(GRADS["brand"], "135deg")} }}
.msg .lesson-card {{ display: block; max-width: 92%; }}
.lesson-card .beside {{ margin: 0 0 8px; }}
.lesson-card .beside .by {{ margin: 0; }}
/* the chat's first words are the page's heading: as big as every step's title */
.lesson-card h1.big {{ display: inline; margin: 0; font-size: 18px; font-weight: 700; line-height: inherit; letter-spacing: 0; }}
#lessons .lesson-card h1.big {{ font-size: 17px; }}
.lesson-card > .muted {{ display: block; margin: 6px 0 0; }}
.lesson + .lesson {{ margin-top: 18px; }}
/* what you type (a command, anywhere: the pages, the chat, the bot's answers), each in a little box of its own,
   never bold */
code {{ display: inline-block; padding: 0 5px; margin: 1px 0; border: 1px solid #bbbbbb; border-radius: {R_S}px; background: #dbdbdb; color: #0a0a0a; font-size: 0.92em; line-height: 1.45; white-space: nowrap; }}
.badge.on-off {{ margin-left: 8px; vertical-align: 2px; }}
/* what a step holds besides its words: this device */
.step-more {{ margin: 10px 0 0; }}
.step-more #in-go {{ margin: 6px 0 0; }}
/* your account: each thing to download a little box to tick, in groups */
.picks {{ margin: 0 0 12px; padding: 0; border: 0; }}
.picks .label {{ display: block; margin: 0 0 6px; padding: 0; }}
.pick {{ display: inline-block; margin: 0 8px 8px 0; cursor: pointer; }}
/* a promotion code: capitals, in a box to copy, green like what it saves */
/* a price's "a month + VAT" and its (i) stay together on one line */
.per {{ white-space: nowrap; }}
.per .more-text {{ white-space: normal; }}
code.promo {{ display: inline-block; padding: 2px 8px; border: 1px dashed #116329; border-radius: {R_S}px; background: #dbdbdb; color: #116329; font-size: 14px; font-weight: 700; letter-spacing: 0.04em; white-space: nowrap; }}
.bars code.promo {{ padding: 0 6px; font-size: 12px; }}
.pick code {{ display: inline-block; padding: 2px 8px; border: 1px solid #bbbbbb; border-radius: {R_S}px; background: #dbdbdb; color: #0a0a0a; font-size: 14px; }}
/* click: water, a gradient with a slow shine across it, and ripples where you touch it and where you move */
.pond {{ position: relative; overflow: hidden; height: 460px; margin: 8px 0 14px; border-radius: {R_XL}px; cursor: pointer; outline: none; -ms-touch-action: none; touch-action: none; background: #1e64c8; background: linear-gradient(160deg, #6ec6ff, #1e64c8 55%, #0b2f73); box-shadow: inset 0 0 60px rgba(0, 20, 80, 0.35); }}
.pond:focus {{ box-shadow: inset 0 0 60px rgba(0, 20, 80, 0.35), 0 0 0 3px #a5b4fc; }}
.pond .shine {{ position: absolute; top: 0; left: -60%; width: 60%; height: 100%; background: linear-gradient(100deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.18), rgba(255, 255, 255, 0)); animation: shine 7s ease-in-out infinite; }}
@keyframes shine {{ 0% {{ left: -60%; }} 100% {{ left: 110%; }} }}
/* the ripples: drawn on a canvas over the water (click.js), carried the way you move, squashed along it */
/* the page you came from, in the water under the ripples: its words crawl up the water and away into the distance,
   the way a film's opening crawl does: a tilted plane, the words sliding up it, fading out near the end. white, like
   the rings. still (for anyone who asked for less motion): all of it at once, to scroll through */
.pond-words {{ position: absolute; top: 0; left: 0; right: 0; bottom: 0; overflow: hidden; perspective: 420px; perspective-origin: 50% 20%; color: #ffffff; pointer-events: none; text-shadow: 0 1px 2px rgba(0, 20, 80, 0.45), 0 2px 14px rgba(0, 20, 80, 0.5); }}
.pond-crawl {{ position: absolute; left: 50%; bottom: 0; width: 620px; margin-left: -310px; text-align: justify; transform-origin: 50% 100%; transform: rotateX(28deg) translateY(100%); }}
.pond-head {{ display: block; margin: 0 0 14px; text-align: center; font-size: 30px; line-height: 1.2; font-weight: 800; letter-spacing: 0.02em; }}
.pond-text {{ display: block; font-size: 22px; line-height: 1.5; font-weight: 700; }}
.pond-text + .pond-head {{ margin-top: 30px; }}
.pond-words.still {{ overflow-y: auto; pointer-events: auto; }}
.pond-words.still .pond-crawl {{ position: static; margin: 0 auto; padding: 24px 0; text-align: center; transform: none; }}
@media (max-width: 699px) {{ .pond-crawl {{ width: 88%; margin-left: -44%; }} .pond-head {{ font-size: 22px; }} .pond-text {{ font-size: 17px; }} }}
.click-back {{ margin: 0 0 12px; }}
/* status: a row each, its state on the right with a dot (green working, red down, yellow works but worth doing, gray
   not set up or not known) */
.status-list {{ margin: 8px 0 0; padding: 0; list-style: none; }}
.status-list li {{ overflow: hidden; padding: 8px 0; border-top: 1px solid #c4c4c4; font-size: 15px; }}
.status-list li:first-child {{ border-top: 0; }}
.status-state {{ float: right; color: #555559; font-size: 14px; }}
.status-state:before {{ content: ""; display: inline-block; width: 8px; height: 8px; margin: 0 6px 1px 0; border-radius: 50%; background: #a3a3a3; }}
.status-state.up {{ color: #0d5a26; }}
.status-state.up:before {{ background: #1fae4b; }}
.status-state.down {{ color: #a11616; font-weight: 700; }}
.status-state.down:before {{ background: #e5262f; }}
.status-state.warn {{ color: #6b4a00; }}
.status-state.warn:before {{ background: #f5b301; }}
/* the warning on every page when something's down (site.js) */
.status-warn {{ margin: 12px 0 0; padding: 10px 16px; border-radius: {R_M}px; background: #f3dcae; color: #3d2600; font-size: 14px; }}
/* its link in its own dark brown, whatever the look's link colour */
html .status-warn a, html .status-warn a:visited, html[data-os] .status-warn a {{ color: #3d2600; text-decoration: underline; }}
.status-warn p {{ margin: 0; }}
.status-warn p + p {{ margin-top: 4px; }}
.status-warn a {{ color: #3d2600; font-weight: 700; }}
/* sign in with google and the rest: their logos in small round buttons, kept together on one line */
.sign-with {{ margin: 2px 0 8px; }}
.sign-with .muted {{ display: inline-block; margin: 0 4px 0 0; vertical-align: middle; line-height: 32px; }}
.sign-logos {{ display: inline-block; white-space: nowrap; vertical-align: middle; }}
.sign-logos .round {{ width: 32px; height: 32px; margin: 0 4px 0 0; background: #e2e2e2; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14); }}
.sign-logos .round:hover {{ background: #ececec; }}
.sign-logos .round svg {{ width: 16px; height: 16px; margin: 8px auto; }}
/* where a rented name can lead: each platform's logo in its colour, on a light chip so the black ones show in dark too */
.platforms {{ display: block; margin: 8px 0 10px; line-height: 0; }}
.platforms img {{ display: inline-block; width: 18px; height: 18px; margin: 0 4px 4px 0; padding: 5px; border: 1px solid #e2e2e2; border-radius: 8px; background: #f7f7f7; vertical-align: top; }}
/* the shop's list of where a name can lead: each platform a chip, its logo and its name */
.platform-list {{ margin: 10px 0 0; }}
.platform-list span {{ display: inline-block; margin: 0 6px 6px 0; padding: 5px 11px 5px 7px; border: 1px solid #e2e2e2; border-radius: 16px; background: #f7f7f7; color: #222; font-size: 13px; line-height: 18px; white-space: nowrap; }}
.platform-list img {{ display: inline-block; width: 18px; height: 18px; margin: 0 6px 0 0; vertical-align: top; }}
/* click's icon, a small circle at the end of a page's introduction and of each heading */
.click-spot {{ display: inline-block; width: 30px; height: 30px; margin: 0 0 0 6px; border-radius: 50%; background: #d0d0d0; color: #1e64c8; text-align: center; vertical-align: middle; text-decoration: none; transition: background-color 0.15s ease, transform 0.15s ease; }}
.click-spot svg {{ display: block; width: 18px; height: 18px; margin: 6px auto; }}
.click-spot:hover, .click-spot:focus {{ background: #c6c6c6; transform: scale(1.08); }}
.center .click-spot {{ margin-right: -36px; }}
.pond canvas {{ position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; }}
@media (max-width: 699px) {{ .pond {{ height: 360px; }} }}
.typer {{ font-family: {MONO_FONT}; font-size: 28px; font-weight: 700; color: #1a7f37; }}
.dots span {{ display: inline-block; width: 8px; height: 8px; margin: 0 2px; border-radius: 50%; background: #444444; animation: blink 1.2s infinite; }}
.dots span + span {{ animation-delay: 0.2s; }}
.dots span + span + span {{ animation-delay: 0.4s; }}
@keyframes blink {{ 0% {{ opacity: 0.25; }} 50% {{ opacity: 1; }} 100% {{ opacity: 0.25; }} }}
/* a command box's title, its words beside it */
.box-head .title {{ display: inline; margin: 0 6px 0 0; }}
.box-head code {{ margin-right: 6px; white-space: nowrap; }}
.cmd dt {{ margin: 0; }}
/* a long example (an email and the new one) wraps on narrow screens instead of running off */
.cmd dt .btn {{ max-width: 100%; white-space: normal; word-wrap: break-word; text-align: left; }}
.cmd dd {{ margin: 2px 0 12px; }}

/* chat: bubbles, yours on the right */
.msg {{ margin: 0 0 14px; text-align: left; }}
.msg.mine {{ text-align: right; }}
.msg .meta {{ display: block; margin: 0 8px 3px; font-size: 12px; color: #343434; }}
.msg.fleeting .meta:after {{ content: " \\00b7  just for now"; }}
.msg.fading {{ opacity: 0; transition: opacity .4s; }}
.bubble {{ display: inline-block; max-width: 80%; box-sizing: border-box; padding: 10px 15px; border-radius: {R_L}px {R_L}px {R_L}px {R_S}px; background: #d0d0d0; text-align: left; line-height: 1.45; word-wrap: break-word; }}
.msg.mine .bubble {{ border-radius: {R_L}px {R_L}px {R_S}px {R_L}px; color: #ffffff; {gradient(GRADS["mine"])} }}
.msg.pending .bubble {{ opacity: 0.7; }}
/* a card under an answer (a channel, the commands): its title and what it says, a tap opens it */
.bubble img {{ display: inline-block; max-width: 180px; margin: 6px 4px 0 0; border-radius: {R_M}px; vertical-align: top; }}
/* a real picture with a helper's line (chat.js): as wide as the bubble lets it, up to 280px, its credit under it */
.bubble .hpic {{ display: block; margin: 8px 0 0; }}
.bubble .hpic img {{ display: block; width: 100%; max-width: 280px; height: auto; margin: 0; background: #c4c4c4; }}
.hpic .credit {{ display: block; max-width: 280px; margin: 4px 2px 0; font-size: 11px; line-height: 1.35; color: #3c3c3c; }}
.hpic .credit a {{ color: inherit; }}
.card .bubble {{ background: #dbdbdb; }}
.room-head {{ display: flex; flex-wrap: wrap; align-items: center; }}
.room-head .who {{ flex: 0 1 auto; padding: 0; }}
.room-head .by {{ margin: 0; }}
.room-head [data-signed-in] {{ margin-left: auto; }}
.empty {{ text-align: center; padding: 40px 0; }}
.composer {{ display: flex; align-items: center; padding: 8px; border-radius: {R_XL}px; background: #d0d0d0; }}
.composer textarea {{ flex: 1 1 auto; display: block; height: 24px; max-height: 24px; padding: 8px 12px; margin: 0; border: 0; background: transparent; color: inherit; font-size: 16px; line-height: 24px; resize: none; outline: 0; overflow-y: auto; }}
.attached img {{ height: 72px; margin: 0 4px 0 0; border-radius: {R_M}px; vertical-align: middle; }}
/* suggestions: one row, sideways when there are more than fit (never a pile on a phone) */
.hints {{ margin: 0 0 8px; padding: 0 0 4px; white-space: nowrap; overflow-x: auto; overflow-y: hidden; }}
.hints .chip {{ margin-top: 0; margin-bottom: 0; }}
.divider {{ margin: 22px 0 16px; text-align: center; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #343434; }}
.msg .note {{ display: inline-flex; max-width: 80%; text-align: left; }}
/* the chat: one fixed height, signed in or not (taller now it holds the tutorial). the conversation (or the example and sign-in) scrolls inside it,
   the box you write in stays at its foot */
.room {{ box-sizing: border-box; display: flex; flex-direction: column; height: 720px; margin: 16px 0 0; padding: 16px 14px 14px; border: 1px solid #6d7693; border-radius: {R_XL}px; background: #c6ccdf; }}
.room > * {{ flex: none; }}
.room > #intro, .room > #chat-log {{ flex: 1 1 0%; min-height: 0; overflow-y: auto; margin: 0 -6px 8px; padding: 0 6px; }}
/* the chat's lists (chat.js): a row of them on top, sideways when they don't fit; one open takes the conversation's place */
.room-tools {{ margin: 0 -6px 8px; padding: 0 6px 2px; white-space: nowrap; overflow-x: auto; overflow-y: hidden; }}
.room-tools .btn {{ margin: 0 4px 0 0; }}
.room-tools .btn[aria-pressed="true"] {{ background: #c7d2fe; color: #1e1b4b; }}
.room.ctl-open > #chat-log, .room.ctl-open #chat-drift {{ display: none; }}
/* one row on top: the lists' buttons, the wave beside them when there's room (under them when not), and the radio */
.room-top {{ display: flex; flex-wrap: wrap; align-items: center; column-gap: 12px; }}
.room-top > .room-tools {{ flex: 0 1 auto; max-width: 100%; }}
.room-top > .drift {{ flex: 1 1 320px; min-width: 260px; }}
.room-top > .radio-mini {{ flex: 1 1 260px; max-width: 420px; }}
.room > .ctl {{ flex: 1 1 0%; min-height: 0; overflow-y: auto; margin: 0 -6px 8px; padding: 0 6px; }}
.ctl-head {{ display: flex; align-items: center; justify-content: space-between; margin: 0 0 10px; }}
.ctl-head .title {{ margin: 0; }}
.ctl-said {{ margin: 0 0 12px; padding: 8px 12px; border-left: 3px solid #4f46e5; border-radius: {R_S}px; background: #dbdbdb; font-size: 14px; }}
.ctl-said code {{ font-weight: 700; }}
.ctl-group {{ margin: 0 0 16px; }}
.ctl-group > .label {{ margin: 0 0 6px 4px; }}
.ctl-group > .muted {{ margin: 6px 4px 0; }}
.ctl-list {{ padding: 0 12px; border-radius: {R_L}px; background: #dbdbdb; box-shadow: 0 1px 2px rgba(0, 0, 80, 0.10); }}
.ctl-row {{ display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; padding: 9px 0; border-top: 1px solid #c2c2c2; }}
.ctl-row:first-child {{ border-top: 0; }}
.ctl-row.inner {{ margin-left: 16px; padding: 6px 0; }}
.ctl-what {{ flex: 1 1 160px; min-width: 0; margin: 0 8px 0 0; }}
.ctl-what b, .ctl-what .muted {{ display: block; }}
.ctl-do {{ flex: none; }}
.ctl-do .btn, .ctl-do select, .ctl-do input {{ margin: 3px 0 3px 6px; vertical-align: middle; }}
.ctl .btn[disabled], .ctl select[disabled], .ctl input[disabled] {{ opacity: 0.45; cursor: default; }}
.ctl-do select, .ctl-row .field {{ padding: 5px 8px; border: 1px solid #6d7693; border-radius: {R_S}px; background: #e6e6e6; color: inherit; font: inherit; font-size: 14px; }}
.ctl-row .field {{ flex: 1 1 140px; min-width: 0; margin: 3px 0; }}
.ctl-row .toggle {{ flex: 1 1 auto; margin: 0; }}
.ctl-range {{ width: 100%; margin: 4px 0; }}
@media (min-width: 700px) {{ .room {{ height: 800px; padding: 22px 22px 18px; }} }}
/* signed out, the other ways in and what signing in means come under the chat, so the welcome keeps its height */
.sign-after {{ margin: 12px 2px 0; }}
/* the example a first visit plays: its lines one under another, like the chat, a little smaller */
.example-lines {{ margin: 8px 0 0; }}
.example-lines .msg {{ margin: 0 0 6px; }}
.example-lines .card.plain.note {{ display: block; max-width: 80%; }}
.example-lines .bubble, .example-lines .card.plain.note {{ font-size: 13px; line-height: 1.35; padding: 6px 11px; }}
/* a narrow phone (320 wide): starting without an email gets a line of its own, under the email */
@media (max-width: 359px) {{
  #sign-in {{ flex-wrap: wrap; }}
  #sign-in #chat-guest {{ order: 3; width: 100%; margin: 6px 0 0; }}
}}
.room .bubble {{ background: #dbdbdb; box-shadow: 0 1px 2px rgba(0, 0, 80, 0.10); }}
.room .msg.mine .bubble {{ box-shadow: none; }}
.room .card.plain.note {{ border: 1px solid #a5b4fc; border-left: 4px solid #4f46e5; box-shadow: 0 1px 2px rgba(0, 0, 80, 0.10); }}
.room .composer {{ background: #dbdbdb; border: 1px solid #6d7693; }}
/* replying: a plain button under a channel's message (yours too), beside its share */
.msg .reply-to {{ display: inline-block; margin: 4px 0 0 6px; padding: 3px 10px; border: 0; border-radius: 999px; background: #e0e3f5; color: #1e2a8a; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }}
.msg .reply-to:hover, .msg .reply-to:focus {{ background: #c7d2fe; }}
.msg.mine .share-line {{ text-align: right; }}
/* who wrote it: their name a button, it opens what you can do with them */
.who-btn {{ display: inline-block; margin: 0 1px 0 0; padding: 0 6px; border: 0; border-radius: {R_S}px; background: #c7d2fe; color: #1e1b4b; font: inherit; font-weight: 700; cursor: pointer; }}
.who-btn:hover, .who-btn:focus {{ background: #a5b4fc; }}
.who-btn.contact {{ background: #bfe3c8; color: #14532d; }}
.who-btn.muted {{ opacity: 0.6; }}
/* where they are: the channel beside the name, yours marked */
.who-in {{ display: inline-block; margin: 0 4px 0 3px; padding: 0 6px; border-radius: {R_S}px; background: #e5e7eb; color: #374151; font-size: 12px; font-weight: 600; }}
.who-in.mine {{ background: #d1fae5; color: #065f46; }}
/* a tap on the controls, said in words: a small line on your side, not a bubble */
.msg.action .bubble {{ padding: 4px 12px; border-radius: 999px; background: #d9dcec; color: #2b2f45; font-size: 13px; box-shadow: none; }}
.room .msg.mine.action .bubble {{ background: #d9dcec; color: #2b2f45; }}
.msg.to-ai .meta, .msg.to-one .meta {{ font-weight: 600; }}
/* where your message goes, above the box: a tap changes it */
.send-to {{ display: flex; align-items: center; margin: 0 0 6px; font-size: 13px; color: #3b4160; }}
.send-to span {{ flex: 1 1 auto; min-width: 0; padding: 4px 10px; border-left: 3px solid #4f46e5; background: #e8e8ff; }}
.send-to.ai span {{ border-left-color: #0f766e; background: #d5efe9; }}
.send-to-pick {{ max-width: 100%; overflow: hidden; padding: 3px 10px; border: 0; border-radius: 999px; background: transparent; color: #1e2a8a; font: inherit; font-weight: 600; white-space: nowrap; text-overflow: ellipsis; cursor: pointer; }}
.send-to-pick:hover, .send-to-pick:focus {{ background: #e0e3f5; }}
.send-to-off {{ flex: none; margin-left: 6px; padding: 2px 8px; border: 0; border-radius: 999px; background: none; color: inherit; font-size: 16px; line-height: 1; cursor: pointer; }}
.send-to-off:hover, .send-to-off:focus {{ background: #d9dcec; }}
.where {{ max-height: 260px; overflow-y: auto; margin: 0 0 8px; padding: 10px 12px; border-radius: {R_L}px; background: #dbdbdb; box-shadow: 0 1px 2px rgba(0, 0, 80, 0.10); }}
.where .ctl-head {{ margin: 0 0 6px; }}
.where-row {{ display: block; width: 100%; padding: 7px 8px; border: 0; border-top: 1px solid #c2c2c2; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }}
.where-row:first-child {{ border-top: 0; }}
.where-row b, .where-row .muted {{ display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }}
.where-row.on {{ background: #c7d2fe; border-radius: {R_S}px; }}
.where-own {{ display: block; margin: 4px 0 10px; padding: 8px 10px; border-radius: {R_S}px; background: #eef0fb; }}
.where-own-head {{ display: block; margin: 0 0 2px; font-size: 14px; }}
.where-own-how, .where-own-said {{ display: block; margin: 0 0 6px; }}
.where-own-said {{ margin: 6px 0 0; color: #1e2a8a; font-weight: 600; }}
.where-own-row {{ display: flex; align-items: center; }}
.where-own-slash {{ margin: 0 4px 0 0; font-weight: 700; color: #1e2a8a; }}
.where-own-in {{ margin: 6px 0 0; }}
.where-own-chip {{ margin: 2px 4px 0 0; padding: 2px 8px; border: 0; border-radius: 999px; background: #dfe3fb; color: #1e2a8a; font: inherit; font-size: 13px; cursor: pointer; }}
.where-or {{ margin: 4px 0 4px; font-size: 13px; color: #3b4160; }}
.send-to-new {{ flex: 0 0 auto; margin: 0 0 0 6px; padding: 3px 10px; border: 0; border-radius: 999px; background: #e0e3f5; color: #1e2a8a; font: inherit; font-weight: 600; white-space: nowrap; cursor: pointer; }}
.send-to-new:hover, .send-to-new:focus {{ background: #c7d2fe; }}
.where-own .field {{ flex: 1 1 auto; min-width: 0; margin: 0 6px 0 0; padding: 5px 8px; border: 1px solid #6d7693; border-radius: {R_S}px; background: #e6e6e6; color: inherit; font: inherit; font-size: 14px; }}
/* someone, tapped: who they are to you, and what you can do */
.person {{ margin: -6px 0 14px; padding: 10px 12px; border-radius: {R_L}px; background: #dbdbdb; box-shadow: 0 1px 3px rgba(0, 0, 80, 0.18); font-size: 14px; text-align: left; }}
.person-head {{ display: flex; align-items: flex-start; }}
.person .ctl-do {{ margin: 4px 0 0 -6px; }}
.person .ctl-said {{ margin: 8px 0 0; }}
.person .ctl-do .btn, .ask-card .btn, .chan-bar .btn {{ margin: 3px 0 3px 6px; }}
.person select, .ask-card select {{ padding: 5px 8px; border: 1px solid #6d7693; border-radius: {R_S}px; background: #e6e6e6; color: inherit; font: inherit; font-size: 14px; vertical-align: middle; }}
/* a contact request, in the chat: how close, accept, decline, mute */
.ask-card {{ margin: 6px 0 0 2px; }}
.ask-card select {{ margin: 3px 0; }}
/* the channel you talk in, on top: its name, who's here, mute */
.chan-bar {{ display: flex; flex-wrap: wrap; align-items: center; margin: 0 0 8px; padding: 6px 10px; border-radius: {R_L}px; background: #dbdbdb; box-shadow: 0 1px 2px rgba(0, 0, 80, 0.10); }}
.chan-name {{ flex: 1 1 120px; min-width: 0; margin: 0 8px 0 0; }}
.chan-name b {{ display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }}
.chan-seats {{ flex: 0 1 auto; }}
.chan-seats .who-btn {{ margin: 2px 4px 2px 0; padding: 2px 8px; }}
.room.ctl-open > .chan-bar {{ display: none; }}
/* someone writing in it: one quiet line under the conversation, fading in and out (chat.js) */
.room > .writing-now {{ height: 16px; margin: -8px 6px 2px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; line-height: 16px; font-size: 12px; opacity: 0; transition: opacity 0.4s; }}
.room > .writing-now.on {{ opacity: 1; }}
.room.ctl-open > .writing-now {{ display: none; }}
/* what's on now (chat.js): one slim line above the chat, turning slowly; today's starters over the box; busy channels
   nearby in the chat while yours is quiet */
.live-strip {{ display: flex; align-items: center; margin: 0 0 6px; padding: 0 4px; overflow: hidden; white-space: nowrap; font-size: 13px; line-height: 22px; color: #3b4160; transition: opacity 0.25s ease; }}
.live-strip.turning {{ opacity: 0; }}
.live-dot {{ flex: none; width: 7px; height: 7px; margin: 0 7px 0 2px; border-radius: 50%; background: #1a7f37; animation: live-pulse 2.4s ease-in-out infinite; }}
@keyframes live-pulse {{ 0%, 100% {{ opacity: 1; }} 50% {{ opacity: 0.35; }} }}
.live-item {{ flex: 0 1 auto; min-width: 0; padding: 0 4px; border: 0; border-radius: 999px; background: none; color: #1e2a8a; font: inherit; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; cursor: pointer; }}
.live-item:hover, .live-item:focus {{ background: #e0e3f5; }}
.live-sep {{ flex: none; margin: 0 3px; color: #6d7693; }}
.room.ctl-open > .live-strip, .room.ctl-open .starters {{ display: none; }}
.starters-say {{ margin: 0 6px 0 4px; font-size: 12px; font-weight: 700; color: #4b5170; }}
.busy-near {{ margin: 10px 0 6px; padding: 6px 12px 8px; border-radius: {R_L}px; background: #dbdbdb; box-shadow: 0 1px 2px rgba(0, 0, 80, 0.10); }}
.busy-head {{ display: flex; align-items: center; justify-content: space-between; }}
.busy-room {{ padding: 6px 0; border-top: 1px solid #c2c2c2; }}
.busy-head + .busy-room {{ border-top: 0; }}
.busy-top {{ display: flex; align-items: center; justify-content: space-between; }}
.busy-name {{ flex: 1 1 auto; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }}
.busy-top .btn {{ flex: none; margin: 2px 0 2px 8px; }}
.busy-line {{ overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 13px; line-height: 19px; color: #343434; }}
/* vip's entrance: its joined line, marked in vip's gold, shining once when it's new (chat.js) */
.entrance-badge {{ display: inline-block; position: relative; overflow: hidden; margin: 0 0 0 2px; padding: 0 8px; border-radius: 999px; background: #f6c453; background: linear-gradient(135deg, #f6c453, #e0a63a); color: #3d2600; font-size: 12px; font-weight: 700; line-height: 20px; vertical-align: 1px; white-space: nowrap; }}
.entrance-badge.fresh {{ animation: arrive 0.5s ease-out 1; }}
.entrance-badge.fresh:after {{ content: ""; position: absolute; top: 0; bottom: 0; left: -60%; width: 40%; background: linear-gradient(90deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.75), rgba(255, 255, 255, 0)); animation: shine 1.4s ease-in-out 0.3s 1 both; }}
@keyframes arrive {{ 0% {{ opacity: 0; transform: scale(0.7); }} 70% {{ transform: scale(1.08); }} 100% {{ opacity: 1; transform: scale(1); }} }}
/* a phone: smaller, the busiest channel only, its last two lines */
@media (max-width: 400px) {{
  .live-strip {{ font-size: 12px; }}
  .starters .chip {{ padding: 4px 10px; font-size: 13px; }}
  .starters-say, .busy-room + .busy-room, .busy-room .busy-line:nth-last-child(n+3) {{ display: none; }}
}}
/* help: the helper's answer, the apps' commands folded */
.help-said {{ margin: 0 0 16px; line-height: 1.45; }}
.help-said details, .bubble details {{ margin: 8px 0 0; }}
.help-said summary, .bubble summary {{ font-weight: 700; cursor: pointer; }}
.help-said summary:before, .bubble summary:before {{ content: "\\25b8\\00a0"; }}
.help-said details[open] > summary:before, .bubble details[open] > summary:before {{ content: "\\25be\\00a0"; }}
.room .divider, .room .msg .meta {{ color: #4b5170; }}
.composer .compose-input {{ flex: 1 1 auto; display: block; min-width: 0; padding: 8px 12px; margin: 0; border: 0; background: transparent; color: inherit; font-size: 16px; line-height: 24px; outline: 0; }}

/* each step weighed: the good in green, the cost in red, what happens in gray, each a little box of its own */
.weigh {{ margin: 8px 0 2px; font-size: 13px; line-height: 1.3; }}
.weigh span {{ display: inline-block; margin: 2px 4px 2px 0; padding: 3px 9px; border-radius: 999px; }}
.weigh .w-good {{ background: #c6e2cc; color: #1a7f37; }}
.weigh .w-cost {{ background: #b49291; color: #b42318; }}
.weigh .w-then {{ background: #d5d5d5; color: #343434; }}
/* the tour's own clock: a thin line along its foot, filling while a step reads itself, before it moves on */
.tour {{ position: relative; }}
.tour-clock {{ position: absolute; left: 14px; right: 14px; bottom: 3px; height: 3px; border-radius: 999px; background: #cbcbcb; overflow: hidden; }}
.tour-clock span {{ display: block; width: 0; height: 100%; background: #4f46e5; }}
/* a discovery as a whole: a wave of boxes, each as tall as its topic's %, the strongest in the middle. it slides
   away while older messages are read (chat.js), and back toward the newest */
.drift {{ flex: none; margin: 0 0 8px; overflow: hidden; transition: max-height 0.3s ease, opacity 0.25s ease, margin 0.3s ease; }}
.drift.tucked {{ opacity: 0; margin-bottom: 0; }}
.drift-row.wave {{ display: flex; align-items: stretch; justify-content: center; height: 104px; }}
.wave-col {{ position: relative; display: flex; flex-direction: column; justify-content: flex-end; flex: 1 1 0; min-width: 0; max-width: 88px; box-sizing: border-box; height: 100%; margin: 0 2px; padding: 16px 0 16px; text-align: center; }}
.wave-pct {{ display: block; font-size: 11px; line-height: 14px; white-space: nowrap; }}
.wave-pct b {{ font-weight: 700; }}
.wave-pct i {{ margin-left: 3px; font-style: normal; font-weight: 700; }}
.wave-box {{ display: block; flex: none; border-radius: 10px 10px 3px 3px; background: #c2c2c2; transition: height 0.6s ease; }}
.wave-name {{ position: absolute; left: 0; right: 0; bottom: 0; overflow: hidden; font-size: 10px; font-weight: 600; line-height: 14px; white-space: nowrap; text-overflow: ellipsis; }}
.wave-pct .up {{ color: #1f6b3a; }}
.wave-pct .down {{ color: #a3261e; }}
.drift-head {{ margin: 0 0 6px; font-size: 12px; font-weight: 600; color: #556173; }}
/* one row: the squares that don't fit stay out (chat.js), never a second line */
.drift-row {{ display: flex; flex-wrap: nowrap; align-items: flex-end; overflow: hidden; }}
.drift-row .square {{ display: flex; flex-direction: column; justify-content: flex-end; flex: none; box-sizing: border-box; margin: 0 8px 8px 0; padding: 4px 5px; overflow: hidden; border-radius: {R_S}px; background: #c2c2c2; color: #1f1f1f; text-align: left; line-height: 1.15; transition: width 0.4s ease, height 0.4s ease; }}
.drift-row .square b {{ display: block; font-weight: 700; white-space: nowrap; }}
.drift-row .square span {{ display: block; overflow: hidden; font-size: 10px; font-weight: 600; white-space: nowrap; text-overflow: ellipsis; }}
.drift-row .square i {{ display: block; font-size: 10px; font-style: normal; font-weight: 700; white-space: nowrap; }}
.drift-row .up {{ color: #1f6b3a; }}
.drift-row .down {{ color: #a3261e; }}
.saved-row {{ margin: 0 0 14px; }}
/* sharing: under a message, and the places to post it */
.share-line {{ display: block; }}
/* status dots: here (green), flying in the universe (blue), here today (yellow), away longer (red), paused (orange),
   no email yet (grey), an ai helper (purple). each says its words too (chat.js) */
.dot {{ display: inline-block; width: 8px; height: 8px; margin: 0 6px 1px 0; border-radius: 50%; vertical-align: middle; background: #9ca3af; }}
.dot-green {{ background: #22c55e; }}
.dot-blue {{ background: #3b82f6; }}
.dot-yellow {{ background: #eab308; }}
.dot-red {{ background: #ef4444; }}
.dot-orange {{ background: #f97316; }}
.dot-grey {{ background: #9ca3af; }}
.dot-purple {{ background: #a855f7; }}
.who-btn .dot {{ width: 7px; height: 7px; margin-right: 4px; }}
.msg .share {{ display: inline-block; margin: 4px 8px 0; padding: 2px 8px; border: 0; border-radius: {R_S}px; background: transparent; color: #4f46e5; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }}
.msg .share:hover, .msg .share:focus {{ background: #e6e6f2; }}
.share-menu {{ display: block; margin: 6px 8px 0; }}
.share-menu a, .share-menu button {{ display: inline-block; margin: 0 0 6px 6px; padding: 5px 10px; border: 0; border-radius: {R_S}px; background: #e6e6f2; color: #1f1f1f; font: inherit; font-size: 12px; font-weight: 600; text-decoration: none; cursor: pointer; }}
.share-menu a:hover, .share-menu button:hover {{ background: #d6d6ea; }}
.invite-note {{ margin: 0 0 12px; padding: 10px 12px; border-radius: {R_M}px; background: #e6e6f2; font-size: 14px; font-weight: 600; }}
/* the tutorial, compact: on a computer every step fits the chat without scrolling. more than one example: each its
   own little chat, side by side there, a line between them */
#lessons .msg {{ margin: 0 0 6px; }}
.choices {{ margin: 6px 0 2px; }}
.choices .btn {{ margin: 0 6px 6px 0; }}
#lessons .msg .meta {{ margin: 0 6px 2px; font-size: 11px; }}
#lessons .bubble {{ padding: 7px 12px; font-size: 14px; line-height: 1.4; }}
#lessons .examples .bubble, #lessons .examples .card.plain.note {{ font-size: 13px; line-height: 1.35; padding: 6px 11px; }}
#lessons .lesson-card {{ font-size: 15px; }}
.bars td.name {{ white-space: nowrap; }}
/* the email area, lit when the tour ends or is skipped: where it all starts */
@keyframes glow {{ 0% {{ box-shadow: 0 0 0 0 rgba(79, 70, 229, 0.55); }} 70% {{ box-shadow: 0 0 0 12px rgba(79, 70, 229, 0); }} 100% {{ box-shadow: 0 0 0 0 rgba(79, 70, 229, 0); }} }}
#sign-in.glow {{ border-color: #4f46e5; animation: glow 1.6s ease-out 3; }}
/* a plan's note (do to si), beside its name */
.plan-note {{ display: inline-block; width: 36px; height: 36px; margin: 0 10px 0 0; border-radius: 50%; color: #ffffff; font-size: 14px; line-height: 36px; font-weight: 800; text-align: center; vertical-align: middle; letter-spacing: 0; }}
/* a step reads like the bot writing: short bubbles at a chat's width, the conversation resting on the step bar, the
   newest just above it */
#lessons .msg .bubble {{ max-width: 640px; }}
#lessons .msg .weigh {{ margin: 0 0 0 2px; }}
#lessons .lesson-more .muted {{ color: inherit; }}
.lesson-card .lesson-more {{ margin-top: 10px; }}
/* doremi.chat: the whole page is the chat, the places and the footer too, so it has room on every side */
body.chat-page {{ background: #c6ccdf; }}
.chat-page .room {{ margin: 0; padding: 0; border: 0; border-radius: 0; background: transparent; }}
.chat-page .top .btn.soft, .chat-page .top .round {{ background: #dbdbdb; box-shadow: 0 1px 2px rgba(0, 0, 80, 0.10); }}
/* the place you're on: the brand's colours on a layer of their own, faded in and out. a click picks the next place
   before it opens (site.js), so the colour moves there while the page changes, and the new page opens with it there */
.top .nav .btn {{ position: relative; z-index: 0; transition: color 0.6s ease; }}
.top .nav .btn:before {{ content: ""; position: absolute; top: 0; right: 0; bottom: 0; left: 0; z-index: -1; border-radius: inherit; opacity: 0; transition: opacity 0.6s ease; {gradient(GRADS["brand"], "135deg")} }}
.top .nav .btn[aria-current], .top .nav .btn.picked {{ color: #ffffff; }}
.top .nav .btn[aria-current]:before, .top .nav .btn.picked:before {{ opacity: 1; }}
.top .nav.picking .btn[aria-current] {{ color: #0a0a0a; }}
.top .nav.picking .btn[aria-current]:before {{ opacity: 0; }}
.top .nav.picking .btn.picked {{ color: #ffffff; }}
.top .nav.picking .btn.picked:before {{ opacity: 1; }}
.top .nav .btn[aria-current]:hover {{ background: #d0d0d0; }}
.chat-page .foot {{ margin-top: 24px; }}
.chat-page .foot .card {{ background: #dbdbdb; box-shadow: 0 1px 2px rgba(0, 0, 80, 0.10); }}
/* no email: beside send, until a code is on its way */
#chat-guest {{ flex: none; margin: 0 0 0 8px; }}
/* a button beside a round one or a field is as tall as they are: 40 */
.composer .btn, .release .btn {{ box-sizing: border-box; height: 40px; padding-top: 10px; padding-bottom: 10px; line-height: 20px; }}
/* round buttons in a message box keep their size, however little room the box has */
.composer .round {{ flex: none; margin: 0 0 0 8px; }}
.composer .round:first-child {{ margin: 0 8px 0 0; }}
.composer #chat-voice {{ touch-action: none; }}
.composer.recording textarea, .composer.recording .round {{ display: none; }}
.composer.recording #chat-voice {{ display: inline-block; }}
.recording-bar {{ flex: 1 1 auto; display: flex; align-items: center; min-width: 0; height: 40px; padding: 0 4px 0 12px; }}
.rec-dot {{ flex: none; width: 10px; height: 10px; margin-right: 10px; border-radius: 50%; background: #c62828; }}
.rec-time {{ flex: none; margin-right: 12px; font-weight: 600; }}
.rec-hint {{ flex: 1 1 auto; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 14px; opacity: .75; }}
.recording-bar.cancel .rec-hint {{ color: #c62828; opacity: 1; }}
.recording-bar .rec-cancel {{ flex: none; margin-left: 8px; }}
/* email perks: what an email opens, shown locked to an account without one (chat.js, account.js): muted, a small
lock, and a tap says what it does with the email right there */
.locked {{ opacity: 0.6; }}
.lock-i {{ width: 14px; height: 14px; vertical-align: -2px; }}
.btn .lock-i {{ margin: 0 5px 0 -1px; }}
#chat-voice {{ position: relative; }}
#chat-voice .lock-badge {{ position: absolute; right: -2px; bottom: -2px; width: 15px; height: 15px; padding: 2px; box-sizing: border-box; border-radius: 50%; background: #dbdbdb; color: #0a0a0a; }}
/* a system's look draws small icon buttons: the lock beside its corner, no disc */
html[data-os] #chat-voice .lock-badge {{ right: -8px; bottom: -3px; width: 10px; height: 10px; padding: 0; background: none; }}
.lock-top {{ display: flex; align-items: flex-start; justify-content: space-between; }}
.lock-line {{ flex: 1 1 auto; min-width: 0; margin: 2px 6px 8px 0; font-size: 14px; line-height: 1.4; }}
.lock-keep {{ display: flex; flex-wrap: wrap; align-items: center; }}
.lock-keep .field {{ flex: 1 1 150px; width: auto; min-width: 0; margin: 3px 8px 3px 0; padding: 7px 10px; }}
.lock-keep .btn {{ flex: none; margin: 3px 0; }}
.lock-said {{ margin: 0; }}
.lock-said:not(:empty) {{ margin: 6px 0 0; }}
.ctl-group .lock-mail {{ margin: 8px 4px 0; }}
.lock-row .ctl-what {{ color: #343434; }}
.you-perks {{ margin: 0 0 12px; padding: 0; list-style: none; font-size: 14px; }}
#names-none .lock-i, #you-mail .lock-i {{ margin: 0 5px 0 0; }}
#you-keep-status + .label {{ margin-top: 14px; }}
.you-perks li {{ padding: 3px 0; }}
/* the tutorial, signed in: a card above the box you write in, the step they're on (its chapter lit, do to si), a
   picture and what to send. a command in it, tapped, goes into the box */
.tour-card {{ margin: 0 0 8px; padding: 10px 12px; border-radius: {R_L}px; border-left: 4px solid #4f46e5; background: #dbdbdb; box-shadow: 0 1px 2px rgba(0, 0, 80, 0.10); }}
.tour-top {{ display: flex; flex-wrap: wrap; align-items: center; margin: 0 0 6px; }}
.tour-top #tour-off {{ margin-left: auto; }}
.tour-top #tour-count {{ margin: 0 8px; }}
.tour-note {{ display: inline-block; min-width: 18px; padding: 1px 6px; margin: 0 2px 2px 0; border-radius: 999px; font-size: 12px; line-height: 18px; font-weight: 700; text-align: center; background: #c6c6c6; color: #343434; }}
.tour-note.done {{ background: #b9c3b9; color: #1a7f37; }}
.tour-note.on {{ color: #ffffff; {gradient(GRADS["brand"], "135deg")} }}
.tour-step {{ display: flex; align-items: center; }}
.tour-step .art {{ flex: none; margin: 0 12px 0 0; }}
.tour-step .words {{ flex: 1 1 auto; min-width: 0; font-size: 15px; line-height: 1.45; }}
.tour-step .seatpic {{ width: 120px; }}
.tour-card code {{ display: inline-block; padding: 0 6px; margin: 1px 0; border: 1px solid #a5b4fc; border-radius: {R_S}px; background: #e6e9f7; color: #0a0a0a; font-size: 0.95em; line-height: 1.45; white-space: nowrap; cursor: pointer; }}
.tour-out {{ margin: 0 0 6px; color: #b7791f; }}
.tour-note-art {{ display: flex; align-items: center; max-width: 260px; font-size: 13px; line-height: 1.35; }}
.tour-note-art .tile {{ margin: 0 8px 0 0; }}
@media (max-width: 699px) {{
  .tour-step .art {{ display: none; }}
  .tour-step .words {{ font-size: 14px; }}
}}
/* the release list's form: an email and its button, on one line where there's room */
.release {{ display: flex; flex-wrap: wrap; align-items: center; }}
.release .field {{ flex: 1 1 200px; max-width: 320px; height: 40px; margin: 3px 8px 3px 0; padding: 8px 12px; }}
.release .release-said {{ flex: 1 1 100%; margin: 4px 0 0; }}
/* the emoji beside send: a panel above the box */
.emojis {{ margin: 0 0 8px; padding: 6px; border-radius: {R_L}px; background: #dbdbdb; }}
/* its kinds on top, one row that scrolls sideways; under them the emoji, kind by kind, scrolling down */
.emoji-tabs {{ padding: 0 0 4px; margin: 0 0 4px; border-bottom: 1px solid #c6c6c6; white-space: nowrap; overflow-x: auto; }}
.emoji-tab {{ width: 36px; height: 36px; margin: 0 2px 0 0; padding: 0; border: 0; border-radius: {R_S}px; background: transparent; font-size: 20px; line-height: 36px; cursor: pointer; }}
.emoji-tab:hover, .emoji-tab:focus {{ background: #c6c6c6; }}
.emoji-tab.on {{ background: #c6c6c6; box-shadow: inset 0 -2px 0 #4f46e5; }}
.emoji-list {{ position: relative; max-height: 220px; overflow-y: auto; }}
.emoji-kind {{ display: block; margin: 8px 4px 2px; font-size: 12px; line-height: 16px; font-weight: 700; color: #4a4a4a; }}
.emoji-kind:first-child {{ margin-top: 2px; }}
.emojis .emoji {{ width: 42px; height: 42px; margin: 0; padding: 0; border: 0; border-radius: {R_S}px; background: transparent; font-size: 24px; line-height: 42px; cursor: pointer; }}
.emojis .emoji:hover, .emojis .emoji:focus {{ background: #c6c6c6; }}
/* a name that's a link (a plan in its colour, a title): its own colour, underlined only on hover */
.plan-name a, .title a, [class*="ink-"] > a {{ color: inherit; text-decoration: none; }}
.plan-name a:hover, .title a:hover, [class*="ink-"] > a:hover {{ text-decoration: underline; }}
#chat-code:not([hidden]) ~ #chat-guest {{ display: none; }}
#intro {{ display: flex; flex-direction: column; }}
#intro > #lessons {{ margin-top: auto; }}
#intro > #sign-thread {{ flex: none; }}
/* a conversation's story: your app on one side, the notifications on your phone on the other, each in order */
#lessons .examples.scene {{ column-count: 1; }}
/* the same one writing again: no name again, closer, like any chat */
#lessons .examples [data-scene="me"] + [data-scene="me"] .meta, #lessons .examples [data-scene="note"] + [data-scene="note"] .meta {{ display: none; }}
#lessons .examples [data-scene="me"] + [data-scene="me"], #lessons .examples [data-scene="note"] + [data-scene="note"] {{ margin-top: -2px; }}
#lessons .examples .msg {{ margin-bottom: 4px; }}
#lessons .examples.scene > .scene-app, #lessons .examples.scene > .scene-phone {{ display: block; width: auto; }}
@media (min-width: 900px) {{
  #lessons .examples.scene {{ display: flex; align-items: flex-start; }}
  #lessons .examples.scene > .scene-app {{ flex: 1 1 0%; min-width: 0; margin-right: 24px; }}
  #lessons .examples.scene > .scene-phone {{ flex: 1 1 0%; min-width: 0; }}
}}
#lessons .lesson-card .big {{ font-size: 17px; }}
#lessons .card.plain.note {{ padding: 7px 10px; font-size: 14px; }}
#lessons .lesson + .lesson {{ margin-top: 0; }}
#devices .card {{ padding: 12px 14px; font-size: 14px; }}

#devices ol {{ margin: 6px 0 0; padding-left: 18px; }}
@media (min-width: 900px) {{
  #lessons .examples.pairs {{ display: flex; flex-wrap: wrap; align-items: flex-start; }}
  #lessons .examples.pairs > .pair {{ flex: 1 1 40%; min-width: 0; }}
  #lessons .examples.pairs > .pair:nth-child(2n) {{ margin-left: 24px; padding-left: 24px; border-left: 1px solid rgba(0, 0, 0, 0.14); }}
  #lessons .examples.scene > .scene-phone {{ padding-left: 24px; border-left: 1px solid rgba(0, 0, 0, 0.14); }}
}}
/* a question from the bot with its answers as buttons (may I use your email?) */
.msg .choice {{ margin: 8px 0 0; }}

/* the seats: people in a row, a wave over one and under the next */
/* a step's picture in small pieces, each a line of the chat: the little picture, its words beside it, on the chat
   itself, no box of its own */
#lessons .lesson-art .art-piece {{ display: flex; align-items: center; margin: 4px 0; text-align: left; }}
.art-piece .art {{ flex: none; margin-right: 12px; }}
.art-piece .art .tile {{ margin-right: 4px; }}
/* the apps, each its icon at the top with its trademark to the right, apart from the next: two to a row, one on
   phones */
.lesson-card .app-list {{ display: flex; flex-wrap: wrap; margin: 12px -6px 0; }}
.lesson-card .app {{ display: flex; align-items: flex-start; box-sizing: border-box; width: 50%; padding: 0 6px 12px; }}
.lesson-card .app .tile {{ flex: none; margin: 0 8px 0 0; }}
.lesson-card .app-note {{ flex: 1 1 auto; min-width: 0; font-size: 11px; line-height: 14px; }}
.lesson-card .app-why {{ display: block; width: 100%; padding: 0 6px; font-size: 11px; line-height: 14px; }}
@media (max-width: 419px) {{ .lesson-card .app {{ width: 100%; padding-bottom: 10px; }} }}
.art-piece .words {{ flex: 1 1 auto; min-width: 0; font-size: 13px; line-height: 1.35; }}
/* on a computer the pieces sit side by side, each still its own */
@media (min-width: 900px) {{
  #lessons .lesson-art {{ display: flex; flex-wrap: wrap; align-items: center; max-width: 1100px; }}
  #lessons .lesson-art .art-piece {{ flex: 0 0 auto; max-width: 430px; margin: 0 32px 4px 0; }}
  #lessons .lesson-art > #devices {{ flex: 1 1 100%; }}
  #devices summary {{ cursor: pointer; font-size: 14px; font-weight: 600; margin: 0 0 8px; }}
  #devices summary:before {{ content: "+ "; }}
  #devices[open] summary:before {{ content: "\2212  "; }}
  #devices .cell {{ width: 25%; }}
  #devices .title {{ font-size: 15px; }}
  #devices .card {{ padding: 8px 12px; font-size: 13px; line-height: 1.35; }}
  #devices .tile {{ width: 32px; height: 32px; }}
  #devices p {{ margin: 0; }}
  #devices ol {{ margin: 4px 0 0; }}
  .lesson-art .art-note {{ flex: 1 1 100%; }}
}}
.art-piece .seatpic {{ display: inline-block; width: 170px; max-width: none; margin: 0; }}
.art-piece .seatpic .ratio {{ display: block; }}
.art-piece:nth-child(2) .seatpic {{ width: 68px; }}
/* the plans' notes, small, in their colours */
.art-piece .notes {{ display: inline-block; white-space: nowrap; }}
.art-piece .notes .plan-note {{ width: 26px; height: 26px; margin: 0 2px 0 0; font-size: 10px; line-height: 26px; letter-spacing: -0.3px; }}
.art-note {{ margin: 6px 0 0; }}
.lesson-art {{ max-width: 620px; margin: 2px 0 0; }}

.seatpic .ratio {{ display: block; position: relative; height: 0; }}
.seatpic svg {{ position: absolute; top: 0; left: 0; width: 100%; height: 100%; overflow: visible; }}
.seatpic text {{ font-family: {MONO_FONT}; }}

/* an icon beside its words, not above them */
.beside {{ display: flex; align-items: center; margin: 0 0 12px; }}
.beside > .tile {{ flex: none; margin-right: 12px; }}
/* beside a longer text, the icon stays at its top */
.beside.top {{ align-items: flex-start; }}
.beside > .words {{ flex: 1 1 0%; min-width: 0; }}
.beside .title {{ margin: 0; }}
.beside .label {{ margin: 0 0 2px; }}
.beside p {{ margin: 0; }}

/* navy: across the whole row, in navy */
.card.plan-wide {{ color: #ffffff; {gradient(GRADS["navy"], "135deg")} }}
.plan-wide .plan-main, .plan-wide .plan-more {{ box-sizing: border-box; width: 100%; }}
.plan-wide .plan-name {{ color: #ffffff; }}
.plan-wide .muted, .plan-wide .more-text {{ color: #c7d2fe; }}
.card.plan-wide .badge {{ background: #efefef; color: #000080; }}
.plan-wide .tick {{ background: #efefef; color: #000080; }}
.plan-wide .more {{ background: #3b4ab0; color: #ffffff; }}
.plan-wide .btn, .plan-wide a.btn {{ background: #efefef; color: #000080; box-shadow: none; }}
.plan-wide .btn.soon {{ background: #3b4ab0; color: #ffffff; cursor: default; }}
.plan-wide .btn.soon:hover {{ transform: none; }}
.plan-wide .ticks li {{ break-inside: avoid; page-break-inside: avoid; }}
@media (min-width: 700px) {{
  .card.plan-wide {{ display: flex; align-items: flex-start; }}
  .plan-wide .plan-main {{ width: 36%; padding-right: 28px; }}
  .plan-wide .plan-more {{ width: 64%; }}
  .plan-wide .ticks {{ margin-top: 12px; column-count: 2; column-gap: 28px; }}
}}

/* the shop: a name on one of our domains */
.name-field {{ font-family: {MONO_FONT}; font-size: 22px; font-weight: 700; }}
.forms code {{ font-size: 18px; font-weight: 700; word-wrap: break-word; }}
.forms label {{ cursor: pointer; }}
.forms input {{ margin: 0 6px 0 0; vertical-align: 1px; }}
.display {{ word-wrap: break-word; }}


/* the email page */
.address {{ margin: 4px 0 12px; font-size: 26px; font-weight: 800; letter-spacing: -0.5px; word-wrap: break-word; }}
.address a {{ text-decoration: none; }}
@media (min-width: 1100px) {{ .address {{ font-size: 34px; }} }}
.link-row {{ display: flex; align-items: center; padding: 12px; margin: 0 0 8px; border-radius: {R_L}px; background: #dbdbdb; color: #0a0a0a; text-decoration: none; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06); transition: transform 0.15s ease, box-shadow 0.15s ease; }}
a.link-row, a.link-row:visited {{ color: #0a0a0a; }}
.link-row:hover {{ transform: translateY(-1px); box-shadow: 0 6px 16px rgba(0, 0, 0, 0.08); }}
.link-row .tile {{ flex: none; margin-right: 14px; }}
.link-row .title {{ margin: 0; font-size: 17px; }}

/* radio: the set itself, dark, its dial lit warm, the needle red (the plain look's: the others are their own music
   players, native/radio.css) */
.tuner {{ margin: 8px 0 20px; padding: 18px; border-radius: {R_L}px; color: #f5f5f7; background: #141418; background: linear-gradient(180deg, #26262d, #101014); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 10px 30px rgba(0, 0, 0, 0.18); }}
.dial {{ position: relative; height: 66px; margin: 0 0 16px; overflow: hidden; border-radius: {R_M}px; background: #2a2116; background: linear-gradient(180deg, #3b2e1c, #1b150d); box-shadow: inset 0 2px 10px rgba(0, 0, 0, 0.65); }}
.dial-tick {{ position: absolute; bottom: 8px; width: 1px; height: 7px; margin-left: -1px; background: #8a7552; }}
.dial-tick.big {{ height: 13px; background: #d9b878; }}
.dial-num {{ position: absolute; top: 7px; width: 40px; margin-left: -20px; text-align: center; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; color: #f6d28b; }}
.dial-mark {{ position: absolute; bottom: 25px; width: 10px; height: 10px; margin-left: -5px; padding: 0; border: 0; border-radius: 50%; cursor: pointer; box-shadow: 0 0 0 2px #1b150d; }}
.dial-needle {{ position: absolute; top: 4px; bottom: 4px; width: 2px; margin-left: -1px; background: #ff453a; box-shadow: 0 0 8px #ff453a; transition: left 0.7s cubic-bezier(0.3, 0.7, 0.2, 1); }}
.tuner-now {{ display: flex; align-items: center; }}
.tuner-words {{ flex: 1 1 auto; min-width: 0; }}
.tuner-station {{ display: block; font-size: 12px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: #f6d28b; }}
.tuner-live {{ display: inline-block; margin-left: 8px; color: #ff6961; }}
.tuner-live:before {{ content: ""; display: inline-block; width: 7px; height: 7px; margin: 0 5px 1px 0; border-radius: 50%; background: #ff453a; animation: live 1.6s ease-in-out infinite; }}
@keyframes live {{ 0%, 100% {{ opacity: 1; }} 50% {{ opacity: 0.25; }} }}
.tuner-title {{ display: block; margin: 4px 0 2px; font-size: 24px; line-height: 1.2; font-weight: 800; word-wrap: break-word; }}
.tuner-credit {{ display: block; font-size: 13px; color: #b9b9c3; }}
.tuner a, .tuner a:visited {{ color: #f6d28b; }}
.tuner-bar {{ height: 4px; margin: 12px 0 6px; overflow: hidden; border-radius: 2px; background: #3a3a42; }}
.tuner-bar span {{ display: block; width: 0; height: 100%; background: #f6d28b; }}
.tuner-time {{ font-size: 12px; color: #b9b9c3; }}
.tuner-keys {{ flex: none; margin-left: 12px; white-space: nowrap; }}
.tuner-keys .round {{ margin: 0 2px; background: #2f2f37; color: #f5f5f7; }}
.tuner-keys .round:hover {{ background: #3d3d46; }}
.tuner-keys .round.solid {{ width: 56px; height: 56px; background: #f5f5f7; color: #111114; }}
.tuner-keys .round.solid svg {{ width: 24px; height: 24px; margin: 16px auto; }}
@media (max-width: 599px) {{
  .tuner-now {{ display: block; }}
  .tuner-keys {{ margin: 14px 0 0; text-align: center; }}
}}
/* each station a card that tunes in: its frequency on its colour, what's on right now */
.station {{ position: relative; display: flex; align-items: center; width: 100%; height: 100%; margin: 0; padding: 14px; border: 0; font: inherit; color: inherit; text-align: left; cursor: pointer; }}
.station-freq {{ flex: none; width: 58px; height: 58px; margin-right: 14px; border-radius: 16px; color: #ffffff; font-size: 15px; font-weight: 800; line-height: 58px; text-align: center; box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.18); }}
.station-words {{ flex: 1 1 auto; min-width: 0; }}
.station .title {{ display: block; margin: 0; font-size: 17px; }}
.station-now {{ display: block; margin-top: 4px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }}
/* the genres by name: small, its own line, one line only */
.station-genres {{ display: block; margin-top: 2px; overflow: hidden; color: #3f3f46; font-weight: 600; white-space: nowrap; text-overflow: ellipsis; }}
.station-cell {{ position: relative; height: 100%; }}
img.vagdedes {{ display: block; width: 120px; height: 120px; margin: 0 auto; border-radius: 28px; -ms-interpolation-mode: nearest-neighbor; image-rendering: pixelated; }}
.station-cell .station {{ padding-right: 48px; }}
.station-cell > .share-part.corner {{ position: absolute; top: 8px; right: 8px; float: none; margin: 0; }}
.station-ring {{ display: none; position: absolute; top: 0; right: 0; bottom: 0; left: 0; border: 3px solid; border-radius: {R_L}px; pointer-events: none; }}
.station[aria-pressed="true"] .station-ring {{ display: block; }}
/* playing: three little bars, still here (they move where the browser can do it cheaply and you haven't asked for
   less motion: native/radio.css). on the card that's on air, by the button that's on, by the little player's song */
.eq {{ display: none; height: 11px; margin-right: 6px; vertical-align: -1px; }}
.on-air .eq, html[data-air] .preset[aria-pressed="true"] .eq, html[data-air] .radio-mini-song .eq {{ display: inline-block; }}
.eq i {{ display: inline-block; width: 3px; height: 11px; margin-right: 2px; vertical-align: bottom; background: currentColor; }}
.eq i + i {{ height: 7px; }}
.eq i + i + i {{ height: 9px; margin-right: 0; }}
/* the credits: every song, whose it is, its licence and where it's from */
.credits {{ margin: 0 0 12px; }}
.credits ol {{ margin: 0; padding-left: 22px; }}
.credits li {{ margin: 0 0 6px; }}
/* with the radio's perk, every song in the credits plays when tapped */
html[data-perk] .credits li[data-track] {{ cursor: pointer; }}
html[data-perk] .credits li[data-track]:hover cite {{ text-decoration: underline; }}
.tuner-own {{ display: block; margin: 8px 0 0; }}
/* read aloud (speech.js): the paragraph it's on, lit; the voices in a row */
.saying {{ background: rgba(255, 204, 0, 0.28); box-shadow: 0 0 0 4px rgba(255, 204, 0, 0.28); border-radius: 4px; }}
.listen-voices .btn {{ margin: 0 6px 6px 0; }}
.credits summary .station-dot, .station-dot {{ display: inline-block; width: 10px; height: 10px; margin-right: 8px; border-radius: 50%; }}
/* the stations' buttons, like a car radio's: its number on its colour, its name under it; the one on, lit. however
   many there are, in even rows: nine to a row on wide screens, six on smaller ones, three on phones */
.presets {{ display: flex; flex-wrap: wrap; margin: 0 -4px 14px; }}
.preset {{ -ms-flex: 0 0 auto; flex: 0 0 auto; box-sizing: border-box; width: 10.4%; width: calc(11.111% - 8px); min-width: 0; margin: 0 4px 8px; padding: 6px 6px 7px; border: 0; border-radius: {R_M}px; font: inherit; color: #f5f5f7; text-align: center; cursor: pointer; background: #2a2a31; box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.4); transition: background-color 0.15s ease; }}
.preset:hover {{ background: #34343c; }}
.preset[aria-pressed="true"] {{ background: #f5f5f7; color: #111114; }}
.preset-freq {{ display: block; padding: 5px 0; border-radius: 8px; color: #ffffff; font-size: 16px; font-weight: 800; line-height: 20px; }}
.preset-freq .eq {{ margin: 0 0 0 6px; vertical-align: 0; }}
.preset-name {{ display: block; margin-top: 5px; overflow: hidden; font-size: 12px; font-weight: 700; line-height: 15px; white-space: nowrap; text-overflow: ellipsis; }}
@media (max-width: 1099px) {{ .preset {{ width: 15.9%; width: calc(16.666% - 8px); }} }}
@media (max-width: 599px) {{ .preset {{ width: 30.6%; width: calc(33.333% - 8px); }} }}
/* the chat's little player, above where you write: the station, what's on, play or pause, the next one; a tap on the
   station shows them all */
.radio-mini {{ margin: 0 0 8px; padding: 6px; border-radius: 16px; background: #dbdbdb; box-shadow: 0 1px 2px rgba(0, 0, 80, 0.10); }}
.radio-mini[hidden] {{ display: none; }}
.radio-mini-row {{ display: flex; align-items: center; }}
/* the radio's own loudness, not the device's */
.radio-level-row {{ display: block; margin: 10px 4px 4px; }}
.radio-level {{ display: block; width: 100%; margin: 6px 0 0; }}
.radio-pick {{ display: flex; flex: 1 1 auto; align-items: center; min-width: 0; margin: 0; padding: 0; border: 0; font: inherit; color: inherit; text-align: left; cursor: pointer; background: transparent; }}
.radio-chip {{ flex: none; width: 40px; height: 40px; margin-right: 10px; border-radius: 11px; color: #ffffff; font-size: 11px; font-weight: 800; line-height: 40px; text-align: center; background: #6e6e73; }}
.radio-chip svg {{ display: block; width: 22px; height: 22px; margin: 9px auto; }}
.radio-presets {{ margin: 8px 0 2px; }}
.radio-presets .presets {{ margin-bottom: 4px; }}
.presets.small .preset {{ -ms-flex: 0 0 auto; flex: 0 0 auto; width: 15.9%; width: calc(16.666% - 6px); min-width: 0; margin: 0 3px 6px; padding: 3px; background: transparent; box-shadow: none; }}
.presets.small .preset[aria-pressed="true"] {{ background: #0a0a0a; }}
.presets.small .preset-freq {{ font-size: 13px; white-space: nowrap; overflow: hidden; }}
.radio-more {{ display: inline-block; margin: 0 0 2px 4px; }}
.radio-mini-words {{ flex: 1 1 auto; min-width: 0; font-size: 14px; line-height: 18px; }}
.radio-mini-words b, .radio-mini-song {{ display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }}
.radio-mini-words b {{ font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; }}
.radio-mini .round {{ flex: none; width: 36px; height: 36px; margin-left: 4px; background: transparent; }}
.radio-mini .round svg {{ margin: 8px auto; }}
/* on the other pages: over the page at the bottom of the screen (radio.js lifts it above a tab bar), or in the sidebar,
   just the station, what's on and play */
.radio-mini[data-float] {{ position: fixed; z-index: 45; left: 8px; right: 8px; bottom: 8px; max-width: 460px; margin: 0 auto; box-shadow: 0 4px 18px rgba(0, 0, 0, 0.16); }}
.sys-side .radio-mini[data-float] {{ position: static; flex: none; max-width: none; margin: 8px 0; box-shadow: none; }}
.sys-tabs .radio-mini[data-float] {{ position: absolute; left: 8px; right: 8px; bottom: 100%; margin: 0 auto 8px; text-align: left; }}
.sys-side .radio-mini #radio-next, .sys-side .radio-mini #radio-off {{ display: none; }}
.radio-room {{ height: 0; }}
html[data-radio="tabs"] .radio-room, html[data-radio="float"] .radio-room {{ height: 68px; }}
/* a page that came in place of another: its title takes the keyboard, without a ring around it */
h1[tabindex="-1"]:focus, main[tabindex="-1"]:focus {{ outline: 0; }}
"""
# in memory of warren buffett, for good: his website was always plain html. ours isn't, but its css is plain, and
# works even in browsers no one supports anymore, because to him the trajectory mattered more than the speed. so
# nothing newer than internet explorer 11 understands gets in
CSS_BANNED = ["var(", "--", "grid-", "display: grid", "clamp(", "min(", "max(", "sticky", "object-fit", ":focus-visible",
              ":is(", ":where(", ":has(", "backdrop-filter", "filter:", "aspect-ratio", "inset:", "prefers-", " gap:",
              "row-gap", "@supports", "fit-content", "env(", "@layer", "@container", "place-", "scroll-behavior",
              "background-clip", "outline-offset", "text-decoration-color", "appearance", "-webkit-", "rem;", "vw", "vh"]
for _banned in CSS_BANNED:
    assert _banned not in CSS, f"css that internet explorer 11 doesn't understand: {_banned}"


def sprite() -> str:
    symbols = [f'<symbol id="i-{k}" viewBox="0 0 24 24">{v}</symbol>' for k, v in ICONS.items()]
    symbols += [f'<symbol id="b-{k}" viewBox="0 0 24 24">{v}</symbol>' for k, v in BRAND_ICONS.items()]
    return f'<svg class="sprite" aria-hidden="true" focusable="false"><defs>{"".join(symbols)}</defs></svg>'


def icon(name: str, cls="i") -> str:
    """an icon (a line) or an app's logo (b-..., filled), in the colour of the words around it"""
    if name.startswith("b-"):
        return f'<svg class="i b" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use xlink:href="#{name}"/></svg>'
    return f'<svg class="{cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use xlink:href="#i-{name}"/></svg>'


def tile(name: str, grad: str, size=48) -> str:
    """an app's icon: a rounded square in its colours, its sign in white"""
    grad = grad.replace("g-", "")
    inner = f'<span class="letter">{e(name[2:])}</span>' if name.startswith("t-") else icon(name)
    return f'<span class="tile tile-{size} bg-{grad}" aria-hidden="true">{inner}</span>'


def money(amount):
    """a plan's price: euros here, site.js shows dollars outside europe (by country), the way Stripe charges"""
    return f'<span class="money" data-amount="{amount}">&euro;{amount}</span>'


def pill(text, href, kind="solid", size="m", icon_name=None, attrs="", grad="g-brand", label=None, mono=False) -> str:
    """a button that leads somewhere"""
    cls = ["btn", {"l": "l", "m": "", "s": "s"}[size]]
    cls.append({"solid": "" if grad == "g-brand" else f"bg-{grad[2:]}", "soft": "soft", "page": "plain", "tint": "soft"}[kind])
    words = f'<code>{e(text)}</code>' if mono else e(text)
    aria = f' aria-label="{e(label)}"' if label else ""
    return (f'<a class="{" ".join(c for c in cls if c)}" href="{e(href)}"{aria}{attrs}>'
            f'{icon(icon_name) if icon_name else ""}{words}</a>')


def action(text, kind="solid", size="m", icon_name=None, attrs="", grad="g-brand", label=None, mono=False) -> str:
    """the same, for something the page does: a real button (a form's submit when it sends one)"""
    kind_attr = "submit" if " data-submit" in attrs else "button"
    attrs = attrs.replace(" data-submit", "")
    html = pill(text, "#", kind, size, icon_name, attrs, grad, label, mono)
    return html.replace("<a ", f'<button type="{kind_attr}" ', 1).replace(' href="#"', "", 1)[:-4] + "</button>"


def round_button(name, label, attrs="", kind="soft", size=40) -> str:
    cls = {"soft": "round", "solid": "round solid", "page": "round plain", "tint": "round"}[kind]
    submit = "submit" if " data-submit" in attrs else "button"
    attrs = attrs.replace(" data-submit", "")
    return f'<button type="{submit}" class="{cls}" aria-label="{e(label)}" title="{e(label)}"{attrs}>{icon(name)}</button>'


def badge(text, on=None) -> str:
    cls = f"badge on bg-{on}" if on else "badge"
    return f'<span class="{cls}">{e(text)}</span>'


# the buttons a card ends with: kept together at its foot, however tall its neighbours make it
_CARD_END = re.compile(r'((?:\s*(?:<div class="sp-\d+"></div>)?\s*<(a|button|span)\b[^>]*\bclass="btn[^"]*"[^>]*>(?:(?!</?\2[ >]).)*</\2>)+)\s*$', re.S)


def card(content, kind="", attrs="") -> str:
    m = _CARD_END.search(content)
    if m and m.start() > 0:
        buttons = re.sub(r'^\s*(<div class="sp-\d+"></div>)?\s*', "", m.group(1))
        content = f'<div class="card-body">{content[:m.start()]}</div>\n<div class="card-end">{buttons}</div>'
        kind = (kind + " ends").strip()
    return f'<div class="card{" " + kind if kind else ""}"{attrs}>\n{content}\n</div>'


# share: one quiet button for each part worth sending to a friend (a plan, a station, a story, an answer), never more.
# site.js opens the device's own share sheet, or copies the link where there's none. the link ends in the part's #id,
# which opens it right there, lit up for a moment. the word here (plain, old browsers), each look its own glyph
def share(what, line, href, corner=True, attrs=""):
    """what: after Share, its name (Share this plan); line: the words that go with the link; href: /path/#id"""
    return (f'<button type="button" class="share-part{" corner" if corner else ""}" data-share-part="{e(href)}" '
            f'data-share-line="{e(line)}" aria-label="Share {e(what)}" title="Share"{attrs}>'
            + "".join(icon(f"share-{k}", f"i share-{k}") for k in ("apple", "android", "windows"))
            + '<span class="share-word">Share</span></button>')


# a stable #id from words: lowercase, letters and digits, hyphens between, the first few words
def slug_of(text, words=6):
    return "-".join(re.findall(r"[a-z0-9]+", plain_text(text).lower().replace("’", "").replace("'", ""))[:words])


def gap(h) -> str:
    return f'<div class="sp-{min(SPACES, key=lambda s: abs(s - h))}"></div>'


def grid(items, least=300, cls="", g=None):
    """as many columns as fit: 300 and over make up to 4 across, 400 and over up to 3, 460 and over 2, under 160 six.
    g="g4w": four in one row, two by two when tighter, one by one on phones"""
    g = g or ("g6" if least < 160 else "g2" if least >= 420 else "g3" if least >= 340 else "g4")
    extra = f" {cls}" if cls else ""
    # a card fills its cell (as tall as its neighbours); anything else is kept together in one block
    items = list(items)
    cells = (i if i.startswith('<div class="card') else f"<div>{i}</div>" for i in items)
    # one alone takes the whole width: half of it with nothing beside it is a gap, not a column
    if len(items) == 1:
        g = "g1"
    return f'<div class="grid {g}{extra}">\n' + "\n".join(f'<div class="cell">{c}</div>' for c in cells) + "\n</div>"


def cards(items, least=300, kind="", g=None):
    return grid([card(i, kind) for i in items], least, g=g)


def columns(items, least=330):
    kind = " narrow" if least < 300 else " wide" if least >= 420 else ""
    return f'<div class="columns{kind}">\n' + "\n".join(items) + "\n</div>"


def label(text, muted_=False) -> str:
    return f'<span class="label{" muted" if muted_ else ""}">{text if "<" in text else e(text)}</span>'


def muted(html, small=False) -> str:
    return f'<span class="muted{" small" if small else ""}">{html}</span>'


# our name, in each page's introduction: by iDEALISTIC®, to the company
BY = f'<a class="by" href="/about/">by <b>{BRAND}</b></a>'


# click, here and there on every page: its icon, a tap away from the water. the page you were on comes with you,
# its words crawling up under the ripples, to think it over, and a button takes you back (site.js, click.js)
CLICK_SPOT = (f'<a class="click-spot" href="/idealistic.click/" aria-label="Think it over by the water, on Click" '
              f'title="Think it over by the water">{{CLICK_ICON}}</a>')


def hero(eyebrow, h1: str, lead: str, actions: str = "", center=False, art: str = "") -> str:
    h1 = h1.replace("<br><span>", '<br><span class="accent">')
    # the title's first line on its own, so each system can put it where it goes: a navigation bar's middle, a
    # toolbar, a header bar, or left where it is as a large title. the line after it stays in the page
    first, sep, rest = h1.partition("<br>")
    h1 = f'<b class="h-title">{first}</b>{sep}{rest}'
    top = BY + "\n" + (label(eyebrow) + "\n" if eyebrow else "")
    more = f'\n<div class="sp-8"></div>\n{actions}' if actions else ""
    # a picture above it all (a product's icon) is inside, so it starts where each system's page does, under its bars
    art = f'<div class="hero-art">{art}</div>\n' if art else ""
    return f"""<div class="hero{" center" if center else ""}">
{art}{top}<hgroup>
<h1 class="display">{h1}</h1>
<p class="lead">{lead} {CLICK_SPOT}</p>
</hgroup>{more}
</div>"""


def section(sid, lab, title, body, lead=None, share_=""):
    intro = f'\n<p class="intro">{lead}</p>' if lead else ""
    # a section worth sending as a whole: its share beside its label
    share_ = share_ + "\n" if share_ else ""
    return f"""
<section class="section" id="{sid}">
{share_}{label(lab)}
<h2>{title} {CLICK_SPOT}</h2>{intro}
{body}
</section>
"""


def ld(data) -> str:
    """what a page is, for search engines (schema.org, as json-ld)"""
    text = _json.dumps({"@context": "https://schema.org", **data}, ensure_ascii=False).replace("</", "<\\/")
    return f'    <script type="application/ld+json">{text}</script>\n'


def plain_text(html: str) -> str:
    # no space left before a full stop or comma where a link ended
    return re.sub(r" ([.,;:!?)])", r"\1", re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", " ", html)))).strip()


# a page's description from its first words: whole sentences that fit, or whole words, never cut mid-word
def short_description(html: str, most=155) -> str:
    text = plain_text(html)
    if len(text) <= most:
        return text
    cut = text[:most + 1]
    end = max(cut.rfind(". "), cut.rfind("? "), cut.rfind("! "))
    return cut[:end + 1] if end > 60 else cut[:most].rsplit(" ", 1)[0].rstrip(",;:") + "…"


# who we are, for search engines: the company's own record is the one profile it has (no social accounts)
ORG_ID = SITE + "/#organization"
ORGANIZATION = {"@type": "Organization", "@id": ORG_ID, "name": BRAND, "legalName": COMPANY, "url": SITE + "/",
                "logo": SITE + "/assets/img/icon-600.png", "email": SEND_EMAIL,
                "identifier": {"@type": "PropertyValue", "propertyID": "Estonian registry code", "value": REGISTRY_CODE},
                "address": {"@type": "PostalAddress", "streetAddress": "Järvevana tee 9", "addressLocality": "Tallinn",
                            "postalCode": "11314", "addressCountry": "EE"},
                "contactPoint": {"@type": "ContactPoint", "contactType": "customer support", "email": SEND_EMAIL,
                                 "url": SITE + "/idealistic.help/#contact"},
                "sameAs": [COMPANY_DETAILS] + [u for _, _, _, u in COMPANY_LINKS if u]}
PUBLISHER = {"@type": "Organization", "@id": ORG_ID, "name": BRAND, "url": SITE + "/"}

# how this website is made, said in plain html too (the about page, the footer, llms.txt), since crawlers rarely run
# what adds it: the words of the story about it (warren-buffett-in-our-design)
WEBSITE_LINE = ("Its CSS is plain, and works even in browsers no one supports anymore, Internet Explorer 11 included. "
                "Each device's own look, on iPhone and iPad, Android, Mac, Windows and Linux, is added on top of it, so "
                "a browser that doesn't understand it keeps the plain one, and nothing breaks.")
WEBSITE = {"@type": "WebSite", "@id": SITE + "/#website", "name": BRAND, "url": SITE + "/", "inLanguage": "en",
           "description": WEBSITE_LINE, "publisher": PUBLISHER}


# ---------- each device's own look (system.css): iphone and ipad, android, mac, windows, linux (gnome) ----------
# a tiny script, before anything shows, says which system, which size and whether it's the installed app, on <html>:
# data-os (ios, android, mac, windows, gnome), data-form (phone, tablet, desktop), data-mode (app, page). a look picked
# on the account page wins over the device's. old browsers (internet explorer 11) skip it all and keep site.css alone:
# system.css only loads where a colour scheme is known, which they don't know, and its rules all need data-os
SYSTEM_DETECT = """(function () {
  var d = document.documentElement, u = navigator.userAgent, uad = navigator.userAgentData;
  var p = (uad && uad.platform) || navigator.platform || '', touch = navigator.maxTouchPoints || 0;
  var family, form, small, app, era, places = __PLACES__, store = null;
  // modern: the browser draws the looks with variables (system.css). the older eras are plain css (retro.css), so
  // even the browsers of their own day draw them
  var modern = !!(window.CSS && CSS.supports && CSS.supports('color', 'var(--a)'));
  var RETRO = /^(ios7|ios6|android5|android4|winphone|blackberry|symbian|palm|mac10|macaqua|mac9|system7|windows8|windows7|vista|windowsxp|windows98|windows95|kindle)$/;
  // the newer looks that aren't their system's main line: each drawn on its family's ways around, in its own colours
  var KIN = {tvos: 'ios', oneui: 'android', harmony: 'android', chromeos: 'android', googletv: 'android', tizen: 'android', lgtv: 'android',
    playstation: 'android', 'switch': 'android', xbox: 'windows', fedora: 'gnome', kde: 'gnome', mint: 'gnome', elementary: 'gnome', xfce: 'gnome', ubuntu: 'gnome',
    winphone: 'windows', blackberry: 'android', symbian: 'android', palm: 'android', mac9: 'mac', system7: 'mac', vista: 'windows', kindle: 'android'};
  try { store = window.localStorage; } catch (e) {}
  // which system. tvs, consoles, e-readers and the phones before the iphone first: they say android or windows too
  var own = '';
  if (/PlayStation/.test(u)) { family = 'android'; form = 'tv'; own = 'playstation'; }
  else if (/Xbox/.test(u)) { family = 'windows'; form = 'tv'; own = 'xbox'; }
  else if (/Nintendo/.test(u)) { family = 'android'; form = 'tv'; own = 'switch'; }
  else if (/AppleTV|tvOS/.test(u)) { family = 'ios'; form = 'tv'; own = 'tvos'; }
  else if (/Tizen/.test(u) && /TV/.test(u)) { family = 'android'; form = 'tv'; own = 'tizen'; }
  else if (/Web0S|NetCast|webOS.*TV/i.test(u) && /TV|Web0S/.test(u)) { family = 'android'; form = 'tv'; own = 'lgtv'; }
  else if (/Android/.test(u) && /\bTV\b|GoogleTV|AFT[A-Z]|BRAVIA|CrKey|SHIELD/.test(u)) { family = 'android'; form = 'tv'; own = 'googletv'; }
  else if (/Kindle\/|Kobo|PocketBook/.test(u) || (window.matchMedia && matchMedia('(update: slow)').matches)) { family = 'android'; form = 'tablet'; own = 'kindle'; }
  else if (/Windows Phone|IEMobile|Windows Mobile/.test(u)) { family = 'windows'; form = 'phone'; own = 'winphone'; }
  else if (/BlackBerry|BB10|RIM Tablet|PlayBook/.test(u)) { family = 'android'; form = /Tablet|PlayBook/.test(u) ? 'tablet' : 'phone'; own = 'blackberry'; }
  else if (/Symbian|SymbOS|Series ?60|S60/.test(u)) { family = 'android'; form = 'phone'; own = 'symbian'; }
  else if (/webOS|hpwOS/.test(u)) { family = 'android'; form = /Tablet|TouchPad/.test(u) ? 'tablet' : 'phone'; own = 'palm'; }
  else if (/Mac_P(ower)?PC|68K|Mac_68000/.test(u) || (/PPC|PowerPC/.test(u) && !/OS X/.test(u))) { family = 'mac'; form = 'desktop'; own = /68K|68000/.test(u) ? 'system7' : 'mac9'; }
  else if (/Windows (95|98)|Win(95|98)|Win 9x/.test(u)) { family = 'windows'; form = 'desktop'; own = /95/.test(u) ? 'windows95' : 'windows98'; }
  if (own) {}
  else if (/iPhone|iPod/.test(u)) { family = 'ios'; form = 'phone'; }
  else if (/iPad/.test(u) || (/Macintosh/.test(u) && touch > 1)) { family = 'ios'; form = 'tablet'; }
  else if (/Android|CrOS/.test(u)) { family = 'android'; small = Math.min(screen.width, screen.height) < 600; form = /CrOS/.test(u) ? 'desktop' : small ? 'phone' : 'tablet'; }
  else if (/Mac/i.test(p) || /Macintosh/.test(u)) { family = 'mac'; form = 'desktop'; }
  else if (/Win/i.test(p) || /Windows/.test(u)) { family = 'windows'; form = 'desktop'; }
  else { family = 'gnome'; form = 'desktop'; }
  // and which of its eras, as far as the browser says. chrome no longer says which android, windows or mac in its
  // user agent: it says when asked (below), and that's kept for the next page
  function num(re) { var x = re.exec(u); return x ? parseFloat(x[1].replace('_', '.')) : 0; }
  var safariOnly = /Safari\//.test(u) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg|OPR|Firefox/.test(u), v;
  // samsung's and huawei's own, on top of android
  var samsung = /SamsungBrowser|SAMSUNG|SM-[A-Z]\d/.test(u), huawei = /HarmonyOS|OpenHarmony|ArkWeb|HUAWEI|HONOR/.test(u);
  function androidEra(n) { return samsung && n >= 9 ? 'oneui' : huawei && n >= 10 ? 'harmony' : n >= 14 ? 'android' : n >= 12 ? 'android12' : n >= 5 ? 'android5' : 'android4'; }
  if (own) era = own;
  else if (family === 'ios') {
    v = num(/OS (\d+)_/);
    // safari's own version still says which (since 26 the system's in its user agent is frozen at 18)
    var safariV = num(/Version\/(\d+)/);
    era = modern && CSS.supports('anchor-name', '--a') ? (safariV === 26 ? 'ios26' : 'ios') : v >= 26 ? 'ios' : v >= 13 ? 'ios18' : v >= 7 || !v ? 'ios7' : 'ios6';
  } else if (family === 'android') {
    v = num(/Android (\d+)/);
    era = /CrOS/.test(u) ? 'chromeos' : /HarmonyOS|OpenHarmony|ArkWeb/.test(u) ? 'harmony' : /Android 10; K\)/.test(u) || !v ? (samsung ? 'oneui' : 'android') : androidEra(v);
  } else if (family === 'mac') {
    v = num(/Mac OS X 10[_.](\d+)/);
    if (v && v <= 9) era = 'macaqua';
    else if (safariOnly) { v = num(/Version\/(\d+)/); era = v >= 27 ? 'mac' : v >= 26 ? 'mac26' : v >= 14 ? 'mac11' : v >= 10 ? 'mac10' : 'macaqua'; }
    else era = 'mac';
  } else if (family === 'windows') {
    v = num(/Windows NT (\d+\.\d+)/);
    era = !v || v >= 10 ? 'windows' : v >= 6.2 ? 'windows8' : v >= 6.1 ? 'windows7' : v >= 6 ? 'vista' : v >= 5.1 ? 'windowsxp' : 'windows98';
  } else {
    era = /Ubuntu/.test(u) ? 'ubuntu' : /Fedora/.test(u) ? 'fedora' : /Mint/.test(u) ? 'mint' : /Konqueror|Falkon/.test(u) ? 'kde' : 'gnome';
  }
  if (store && store.getItem('idealistic-era') && !own && /^(android|oneui|harmony|mac|windows)/.test(era)) era = store.getItem('idealistic-era');
  // the installed app, in any of its window styles (with our own title bar it isn't "standalone")
  app = navigator.standalone === true || (!!window.matchMedia && ['standalone', 'window-controls-overlay', 'minimal-ui', 'fullscreen'].some(function (m) { return matchMedia('(display-mode: ' + m + ')').matches; }));
  // foldables: a phone on its cover screen, a tablet open. said again whenever it folds or unfolds. half folded, the
  // browser says where the fold runs: side by side (a book) or one above the other (a laptop on a table)
  var FOLDS = /SM-F[79]\d\d|Fold|Flip|razr|Mate X|Magic V|Find N|CPH2551|CPH2671/i, folding = FOLDS.test(u), fold = '';
  function shape() {
    var segs = window.viewport && viewport.segments, short = Math.min(screen.width, screen.height);
    if (family === 'android' && !own && !/CrOS/.test(u)) form = short < 600 ? 'phone' : 'tablet';
    if (segs && segs.length > 1) { folding = true; fold = segs[1].left >= segs[0].right - 1 ? 'book' : 'tabletop'; }
    else fold = folding ? (short < 600 ? 'cover' : 'open') : '';
  }
  shape();
  // what this device can carry: the looks made for a screen of its shape and direction. phones are tall, so phones'
  // looks; tablets theirs (ipads, android tablets, e-readers, windows 8's and chromeos' tablets); computers and tvs
  // are wide, so each other's (a macbook can be an xbox, never an iphone). the newer looks want a browser that draws
  // them; the older eras draw anywhere
  var TALL = /^(ios|ios26|ios18|ios7|ios6|android|android12|android5|android4|oneui|harmony|winphone|blackberry|symbian|palm)$/;
  var SQUARE = /^(ios|ios26|ios18|ios7|ios6|android|android12|android5|android4|oneui|harmony|blackberry|palm|kindle|windows8|chromeos)$/;
  var WIDE = /^(mac|mac26|mac11|mac10|macaqua|mac9|system7|windows|windows10|windows8|windows7|vista|windowsxp|windows98|windows95|chromeos|gnome|gnome3|ubuntu|fedora|kde|mint|elementary|xfce|tvos|googletv|tizen|lgtv|playstation|xbox|switch)$/;
  // the apps' looks (whatsapp, telegram...): their colours and shapes on this device's own ways around, so they fit
  // every screen. they want a browser that draws them
  var APPS = /^(whatsapp|telegram|messenger|instagram|facebook|discord|signal|slack|x|snapchat|tiktok)$/;
  function fits(look) {
    if (!look || look === 'plain' || look === 'html' || look === era) return true;
    if (!RETRO.test(look) && !modern) return false;
    if (APPS.test(look)) return true;
    return (form === 'phone' ? TALL : form === 'tablet' ? SQUARE : WIDE).test(look);
  }
  window.idealisticFits = function (look) { return fits(look) ? '' : !RETRO.test(look) && !modern ? 'browser' : 'screen'; };
  function familyOf(look) { if (APPS.test(look)) return familyOf(era); return KIN[look] || (look.indexOf('ios') === 0 ? 'ios' : look.indexOf('android') === 0 ? 'android' : look.indexOf('mac') === 0 ? 'mac' : look.indexOf('windows') === 0 ? 'windows' : 'gnome'); }
  window.idealisticFamily = familyOf;
  // everything in proportion to the screen: a bigger one (the newer phones, tablets, screens) gets bigger everything,
  // a smaller one smaller, against the size each look is drawn for. phones and tablets by their short side (the same
  // turned sideways), computers by the window, again whenever it changes
  function fit() {
    if (!d.getAttribute('data-os')) { d.style.zoom = ''; if (d.style.removeProperty) d.style.removeProperty('--app-h'); return; }
    var w = form === 'desktop' || form === 'tv' ? window.innerWidth : Math.min(screen.width, screen.height);
    var base = form === 'phone' ? 393 : form === 'tablet' ? 820 : form === 'tv' ? 700 : 1440;
    var z = form === 'tv' ? Math.max(1.5, Math.min(2.6, w / base)) : Math.max(form === 'desktop' ? 0.85 : 0.88, Math.min(form === 'desktop' ? 1.25 : 1.3, w / base));
    z = Math.round(z * 100) / 100;
    d.style.zoom = z;
    // the screen's height in the page's own (scaled) pixels: what a full-screen chat fills
    d.style.setProperty('--app-h', Math.round(window.innerHeight / z) + 'px');
    // half folded: the first half's size and where the second starts, in the page's pixels, so nothing sits on the fold
    var segs = window.viewport && viewport.segments;
    if (segs && segs.length > 1) {
      d.style.setProperty('--fold-a', Math.round((fold === 'book' ? segs[0].width : segs[0].height) / z) + 'px');
      d.style.setProperty('--fold-b', Math.round((fold === 'book' ? segs[1].left : segs[1].top) / z) + 'px');
    }
  }
  // plain html, in memory of warren buffett: no style at all, the pages as the oldest browsers get them (the one
  // line that keeps what's hidden hidden stays). what's still loading is caught as it comes
  var watching = null;
  function bare() {
    var on = d.getAttribute('data-html') !== null, all = document.querySelectorAll ? document.querySelectorAll('link[rel="stylesheet"], style') : [], i;
    for (i = 0; i < all.length; i++) if (!all[i].hasAttribute('data-keep')) all[i].disabled = on;
  }
  // the way out, at the top of every page while it's on: said plainly, one big button
  function exitBar() {
    var on = d.getAttribute('data-html') !== null, bar = document.getElementById('html-exit');
    if (!on) { if (bar) bar.parentNode.removeChild(bar); return; }
    if (bar || !document.body) return;
    bar = document.createElement('div');
    bar.id = 'html-exit';
    bar.innerHTML = '<b>This is plain HTML, the look you picked.</b> <button type="button">Leave plain HTML</button>';
    bar.getElementsByTagName('button')[0].onclick = function () { window.idealisticLook(null); };
    document.body.insertBefore(bar, document.body.firstChild);
  }
  if (document.addEventListener) document.addEventListener('DOMContentLoaded', exitBar);
  function plainHtml(on) {
    if (on) d.setAttribute('data-html', ''); else d.removeAttribute('data-html');
    bare();
    exitBar();
    if (on && !watching && window.MutationObserver && document.readyState === 'loading') {
      watching = new MutationObserver(bare);
      watching.observe(d, {childList: true, subtree: true});
      document.addEventListener('DOMContentLoaded', function () { watching.disconnect(); watching = null; bare(); });
    }
  }
  // the look picked on this device (beside the bell, and in your account): another system's or era's, the plain
  // one, or none, which is always the device's own. the screen's shape stays the device's whichever it is
  function apply(look) {
    var names = ['data-os', 'data-era', 'data-retro', 'data-form', 'data-mode', 'data-installed', 'data-device', 'data-fold'], i;
    // a look this device can't carry isn't drawn: its own instead (kept picked, for when it can again: unfolded)
    look = look && fits(look) ? look : era;
    for (i = 0; i < names.length; i++) d.removeAttribute(names[i]);
    d.style.colorScheme = '';
    plainHtml(look === 'html');
    if (look !== 'plain' && look !== 'html' && (RETRO.test(look) || modern)) {
      d.setAttribute(RETRO.test(look) ? 'data-retro' : 'data-os', RETRO.test(look) ? look : familyOf(look));
      if (!RETRO.test(look)) { d.setAttribute('data-era', look); d.style.colorScheme = 'light dark'; }
      d.setAttribute('data-form', form);
      // installed or in the browser, an app finds its way around the same: phones by the tab bar, the rest by the
      // sidebar. no dock, taskbar or menu bar of ours: the device has its own, and one inside it would only confuse
      d.setAttribute('data-mode', 'page');
      if (app) d.setAttribute('data-installed', '');
      if (fold) d.setAttribute('data-fold', fold);
      d.setAttribute('data-device', form === 'tv' ? familyOf(look) + '-tv' : familyOf(look) === 'ios' && form === 'tablet' ? 'ipad' : familyOf(look) === 'ios' ? 'iphone' : familyOf(look) + '-' + form);
    }
    if (modern) fit();
    tint();
  }
  // the browser's own bar takes the look's background, light or dark with the device
  var BG = {ios: ['#f2f2f7', '#000000'], ios26: ['#f2f2f7', '#000000'], mac26: ['#f5f5f7', '#1e1e1e'], ios18: ['#f2f2f7', '#000000'], ios7: ['#f7f7f7', '#f7f7f7'], ios6: ['#6d84a2', '#6d84a2'],
    android: ['#f0f4f9', '#131314'], android12: ['#fdfbff', '#1b1b1f'], android5: ['#3f51b5', '#3f51b5'], android4: ['#000000', '#000000'],
    mac: ['#f5f5f7', '#1e1e1e'], mac11: ['#ececec', '#1e1e1e'], mac10: ['#ececec', '#ececec'], macaqua: ['#e8e8e8', '#e8e8e8'],
    windows: ['#f3f3f3', '#202020'], windows10: ['#f2f2f2', '#1f1f1f'], windows7: ['#b9d1ea', '#b9d1ea'], windowsxp: ['#0a246a', '#0a246a'],
    gnome: ['#fafafb', '#222226'], gnome3: ['#f6f5f4', '#353535'], ubuntu: ['#fafafa', '#2c2c2c'],
    oneui: ['#f6f6f6', '#000000'], harmony: ['#f1f3f5', '#000000'], chromeos: ['#ffffff', '#202124'], fedora: ['#ffffff', '#242424'],
    kde: ['#eff0f1', '#202326'], mint: ['#f0f0f0', '#2f2f2f'], elementary: ['#fafafa', '#333333'], xfce: ['#f5f5f5', '#2b2b2b'],
    tvos: ['#e6e6e6', '#000000'], googletv: ['#111318', '#111318'], tizen: ['#000000', '#000000'], lgtv: ['#1c1c1e', '#1c1c1e'],
    playstation: ['#0a1022', '#0a1022'], xbox: ['#107c10', '#107c10'], 'switch': ['#ebebeb', '#2d2d2d'],
    winphone: ['#000000', '#000000'], blackberry: ['#1a1a1a', '#1a1a1a'], symbian: ['#0b4ea2', '#0b4ea2'], palm: ['#2b2b2b', '#2b2b2b'],
    mac9: ['#cccccc', '#cccccc'], system7: ['#ffffff', '#ffffff'], windows8: ['#1d1d1d', '#1d1d1d'], vista: ['#1c2a3a', '#1c2a3a'],
    windows98: ['#008080', '#008080'], windows95: ['#008080', '#008080'], kindle: ['#ffffff', '#ffffff'],
    whatsapp: ['#ffffff', '#0b141a'], telegram: ['#ffffff', '#212121'], messenger: ['#ffffff', '#000000'], instagram: ['#ffffff', '#000000'],
    facebook: ['#ffffff', '#242526'], discord: ['#ffffff', '#313338'], signal: ['#ffffff', '#121212'], slack: ['#3f0e40', '#1a1d21'],
    x: ['#ffffff', '#000000'], snapchat: ['#ffffff', '#121212'], tiktok: ['#ffffff', '#121212']};
  var dark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  function tint() {
    var m = document.querySelector && document.querySelector('meta[name="theme-color"]'), look = d.getAttribute('data-era') || d.getAttribute('data-retro');
    if (!m) return;
    if (!m.getAttribute('data-plain')) m.setAttribute('data-plain', m.getAttribute('content'));
    m.setAttribute('content', look && BG[look] ? BG[look][dark && dark.matches ? 1 : 0] : m.getAttribute('data-plain'));
  }
  if (dark && dark.addEventListener) dark.addEventListener('change', tint);
  function picked() { try { return store && store.getItem('idealistic-look'); } catch (e) { return null; } }
  window.idealisticLook = function (look) {
    try { if (look) store.setItem('idealistic-look', look); else store.removeItem('idealistic-look'); } catch (e) {}
    apply(look);
  };
  window.idealisticEra = function () { return era; };
  d.setAttribute('data-looks', era);
  apply(picked());
  // chrome, asked which version of its system this is: the era, kept for next time (and changed now, if it was wrong)
  if (uad && uad.getHighEntropyValues && /^(android|mac|windows)/.test(family) && !/CrOS/.test(u) && !own) {
    uad.getHighEntropyValues(['platformVersion', 'model']).then(function (h) {
      if (!folding && FOLDS.test(h.model || '')) { folding = true; shape(); apply(picked()); }
      if (!h.platformVersion) return;
      var n = parseFloat(h.platformVersion || '0'), minor = parseFloat((h.platformVersion || '').split('.')[1] || '0'), was = era;
      if (own) return;
      if (/^SM-/.test(h.model || '')) samsung = true;
      if (family === 'windows') era = n >= 13 ? 'windows' : n >= 1 ? 'windows10' : n >= 0.2 ? 'windows8' : 'windows7';
      else if (family === 'mac') era = n >= 27 ? 'mac' : n >= 26 ? 'mac26' : n >= 11 ? 'mac11' : minor <= 9 ? 'macaqua' : 'mac10';
      else if (n) era = androidEra(n);
      try { store.setItem('idealistic-era', era); } catch (e) {}
      d.setAttribute('data-looks', era);
      if (era !== was && !picked()) apply(null);
    }, function () {});
  }
  // folding, unfolding or turning: the shape again, and the look redrawn if it's now another size of device
  function reshape() {
    var was = form + fold; shape();
    if (form + fold !== was) apply(picked()); else if (modern) fit();
  }
  if (window.addEventListener) window.addEventListener('resize', reshape);
  if (navigator.devicePosture && navigator.devicePosture.addEventListener) navigator.devicePosture.addEventListener('change', reshape);
  // going from page to page the way the device does (system.css draws it): between the places in the tab bar or sidebar
  // it's a tab switch, deeper in it's pushed in from the side, and back it's popped off. said before the new
  // page shows, so it's here and not in site.js
  function depth(path) { var n = 0, parts = path.split('/'), i; for (i = 0; i < parts.length; i++) if (parts[i]) n++; return n; }
  if (window.addEventListener) window.addEventListener('pagereveal', function (event) {
    var vt = event.viewTransition, act = window.navigation && navigation.activation, from, to, kind;
    if (!vt || !act || !act.from || !act.entry) return;
    from = new URL(act.from.url).pathname; to = location.pathname;
    if (places.indexOf(from) !== -1 && places.indexOf(to) !== -1) kind = 'tab';
    else if (act.navigationType === 'traverse') kind = act.entry.index < act.from.index ? 'pop' : 'push';
    else kind = depth(to) < depth(from) && from.indexOf(to) === 0 ? 'pop' : 'push';
    d.setAttribute('data-go', kind);
    vt.finished.then(function () { d.removeAttribute('data-go'); }, function () { d.removeAttribute('data-go'); });
  });
})();"""
SYSTEM_HEAD = (f'<script>{SYSTEM_DETECT}</script>\n'
               '    <link rel="stylesheet" href="/assets/css/retro.css" media="only all">\n'
               '    <link rel="stylesheet" href="/assets/css/system.css" media="(prefers-color-scheme: light), (prefers-color-scheme: dark)">')


# the oldest of the oldest browsers (no media queries: internet explorer 8 and before, and their kind) get the pages
# as plain html: every stylesheet says "only all", which they don't understand, so they skip it. the one line of
# style they do read keeps what's hidden hidden and the looks' extra ways around out of the way
# each app its own stylesheet (assets/css/apps): how each system, and each of its eras, makes that kind of app. the
# chat like its messages, the shop like its store, your account like its settings, and so on
APP_CSS = [("/doremi.chat/", "chat"), ("/sheer.wtf/", "sheer"), ("/idealistic.club/", "club"),
           ("/idealistic.shop/", "shop"), ("/shop/", "shop"), ("/idealistic.ai/", "ai"),
           ("/idealistic.news/", "news"), ("/idealistic.help/", "help"),
           ("/idealistic.app/", "help"), ("/idealistic.click/", "click"), ("/account/", "account"), ("/about/", "account")]


# each family's finishing touches, last, so they have the final word on their own looks: what makes every page feel
# its system's own (apple's, android's, windows', linux's, tvs', and the older phones' and computers'), and the apps'
# looks over whichever family they sit on. then the radio
# as each one's own music player would show it, on every page since its little player follows you
NATIVE_CSS = ["apple", "android", "windows", "linux", "tv", "retro-phones", "retro-desktops", "apps", "radio"]


def app_css(path: str) -> str:
    name = "chat" if path == "/" else next((n for start, n in APP_CSS if path.startswith(start)), "")
    own = f'    <link rel="stylesheet" href="/assets/css/apps/{name}.css" media="only all">\n' if name else ""
    return own + "".join(f'    <link rel="stylesheet" href="/assets/css/native/{n}.css" media="only all">\n' for n in NATIVE_CSS)


def head(title: str, description: str, path: str, *, index=True, extra="", look="") -> str:
    url = SITE + path
    robots = "index, follow" if index else "noindex, nofollow"
    canonical = f'    <link rel="canonical" href="{e(url)}">\n' if index else ""
    # the browser's own extras kept off our pages: numbers aren't phone links (#4410), the keyboard shrinks the page
    # instead of covering it, no image toolbar (old ie). the app isn't offered for translation either (APP_HEAD)
    translate = ' translate="no"' if "notranslate" in extra else ""
    return f"""<!DOCTYPE html>
<html lang="en"{translate}>
<head>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
    <meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
    <meta http-equiv="imagetoolbar" content="no">
    <title>{BRAND}</title>
    <meta name="description" content="{e(description)}">
    <meta name="robots" content="{robots}">
    <meta name="theme-color" content="#dbdbdb">
    <meta name="color-scheme" content="light">
{canonical}    <link rel="icon" type="image/svg+xml" href="/assets/img/icon.svg">
    <link rel="icon" type="image/png" sizes="180x180" href="/assets/img/icon-180.png">
    <link rel="apple-touch-icon" href="/assets/img/icon-180.png">
{"" if "webmanifest" in extra else APP_LINK}{extra}    <meta property="og:type" content="website">
    <meta property="og:site_name" content="{BRAND}">
    <meta property="og:url" content="{e(url)}">
    <meta property="og:title" content="{e(title)}">
    <meta property="og:description" content="{e(description)}">
    <meta property="og:image" content="{SITE}/assets/img/share.png">
    <meta property="og:image:type" content="image/png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="{BRAND}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:site" content="@idealisticHQ">
    <meta name="twitter:image" content="{SITE}/assets/img/share.png">
    <meta name="twitter:title" content="{e(title)}">
    <meta name="twitter:description" content="{e(description)}">
    <style data-keep>[hidden], .sys-side, .sys-tabs, .sys-window, .sys-home, #looks {{ display: none; }}</style>
    <link rel="stylesheet" href="/assets/css/plain-html.css" media="only all" data-keep>
    <link rel="stylesheet" href="/assets/css/site.css" media="only all">
    <script src="/assets/js/speech.js" defer></script>
    {SYSTEM_HEAD.replace('__PLACES__', _json.dumps([place[3] for place in SYS_PLACES]))}
{app_css(path)}
    <script src="/assets/js/site.js"></script>
</head>
<body{f' class="{look}"' if look else ""}>
{sprite()}
<div class="page">
"""


# a domain's name may break before its dot when there's little room (doremi<wbr>.chat)
def wrappable(text):
    return e(text).replace(".", "<wbr>.")


# the radio's stations (its page, its little player and the bell's note, below)
RADIO = _json.loads((ROOT / "assets/radio.json").read_text(encoding="utf-8"))
assert all(t["license"] in ("CC0 1.0", "CC BY 3.0", "CC BY 4.0", "Public Domain Mark") for s in RADIO["stations"] for t in s["tracks"])
# how many, in words, counted from the stations themselves (radio.js counts the same way)
_COUNT_WORDS = ("no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen",
                "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty")
RADIO_COUNT = _COUNT_WORDS[len(RADIO["stations"])] if len(RADIO["stations"]) < len(_COUNT_WORDS) else str(len(RADIO["stations"]))
RADIO_COUNT_UP = RADIO_COUNT[:1].upper() + RADIO_COUNT[1:]


# the bell's notes, signed out: one per place, in its own words (its page's headline), each gone once you've been there
# or said got it (site.js keeps which, on this browser). signed in, the bell is doremi.chat's notifications (chat.js)
BELL_NOTES = {"doremi": "Meet people who love what you love.", "keeper": "For owners and admins: keeps your groups on their topic.", "sheer": "Coming soon.",
              "club": "Seven characters. One price, or none.", "shop": "A name of your own.", "news": "Straight from us.",
              "faq": "Questions and answers.", "ai": "In our products.", "radio": f"{RADIO_COUNT_UP} stations, always on.", "click": "Water you click or tap to make ripples.",
              "app": "Is it working? For everyone, and on this device."}
# each place's version: a whole number from 0, raised by one whenever something's new there. everyone who saw an
# older one gets its note again (site.js, by cookie, and with the account when signed in). 32 bits at most
BELL_VERSIONS = {"doremi": 0, "keeper": 0, "sheer": 0, "club": 0, "shop": 0, "news": 0, "faq": 0, "ai": 0, "radio": 2, "click": 0, "app": 0}
assert all(isinstance(v, int) and 0 <= v <= 0xFFFFFFFF for v in BELL_VERSIONS.values())


def bell(current: str = "", path: str = "") -> tuple[str, str]:
    """the bell beside your account, and its notes: in the header itself, so on phones they open below the places"""
    notes = "\n".join(
        f'<div class="note" data-note="{e(href)}" data-product="{key}" data-version="{BELL_VERSIONS[key]}"><a href="{e(href)}"><span class="note-icon">{icon(key)}</span>'
        f'<span class="words"><b>{e(text)}</b><br><span class="muted small">{e(BELL_NOTES[key])}</span></span></a>'
        f'<button type="button" class="note-x" data-note-x aria-label="Got it: {e(text)}" title="Got it">&times;</button></div>'
        for key, text, href in NAV if key in BELL_NOTES)
    button = (f'<button type="button" class="round" id="bell" data-api="{API}" aria-label="Notifications" title="Notifications" aria-expanded="false" '
              f'aria-controls="bell-panel"><span class="bell-glyph">{icon("bell")}<span class="bell-count" id="bell-count" hidden></span><span class="bell-state" id="bell-state" hidden></span></span></button>')
    panel = f"""<div class="bell-panel" id="bell-panel" role="dialog" aria-label="Notifications" hidden>
<div id="bell-me" hidden>
<span class="label">Your notifications</span>
<p class="muted small">Everything doremi.chat sends you, whichever app you write in, on this browser.</p>
<p class="small ink-green" id="bell-on" hidden><b>On in this browser.</b> Nothing to turn on: a test one shows what they look like.</p>
<button type="button" class="btn s" id="bell-push">Turn on notifications</button>
<p class="small" id="bell-status" role="status"></p>
<a class="small" id="bell-how" href="/doremi.chat/notifications/" hidden>How, on your device</a>
</div>
<span class="label" id="bell-know">Getting to know us</span>
{notes}
<p class="muted small" id="bell-none" hidden>That's everything: you know your way around. Anything new shows up here.</p>
{bell_places(current, path)}
</div>"""
    return button, panel


# the places a phone's tab bar has no room for, in the bell: always there, never counted. where there's no tab bar
# (the chat, sheer.wtf) all of them. the page you're on isn't one
def bell_places(current, path):
    said = dict(BELL_NOTES, account="All of it, here.")
    places = {p[0]: p for p in SYS_PLACES}
    keys = [k for _, keys in NAV_GROUPS for k in keys] + ["account"]
    rows = "".join(
        f'<div class="note place{" in-dock" if key in SYS_TABS and path not in NO_DOCK else ""}"><a href="{e(places[key][3])}">'
        f'<span class="note-icon">{icon("user") if key == "account" else icon(key)}</span>'
        f'<span class="words"><b>{e(places[key][1])}</b><br><span class="muted small">{e(said[key])}</span></span></a></div>'
        for key in keys if key != current)
    return f'<div class="bell-places"><span class="label">Places</span>\n{rows}</div>'


# the system looks' ways around (system.css shows one, site.css none): a tab bar on phones' pages, a sidebar on bigger
# screens' pages, and in the installed app a dock like the device's own, holding as many as it does (iphone 4,
# android 5, the rest all). what doesn't fit is a list in your account
SYS_PLACES = [  # key, name, short name (tab bar), address, tile colour, where it's in the dock
    ("doremi", "doremi.chat", "Chat", "/", "doremi", "phone"),
    ("keeper", "idealistic.chat", "idealistic.chat", "/idealistic.chat/", "keeper", "big"),
    ("sheer", "sheer.wtf", "sheer.wtf", "/sheer.wtf/", "sheer", "big"),
    ("club", "Club", "Club", "/idealistic.club/", "club", "phone"),
    ("shop", "Shop", "Shop", "/idealistic.shop/", "shop", "phone"),
    ("ai", "AI", "AI", "/idealistic.ai/", "ai", "android"),
    ("radio", "Radio", "Radio", "/radio/", "radio", "big"),
    ("news", "News", "News", "/idealistic.news/", "blue", "big"),
    ("faq", "Help", "Help", "/idealistic.help/", "work", "big"),
    ("app", "idealistic.app", "idealistic.app", "/idealistic.app/", "app", "big"),
    ("click", "Click", "Click", "/idealistic.click/", "email", "big"),
    ("account", "Account", "Account", "/account/", "navy", "phone"),
]
SYS_TABS = ["doremi", "club", "shop", "ai", "account"]
# the chat and sheer.wtf fill the phone's screen: no tab bar there, a way back up top and every place in the bell
NO_DOCK = {"/", "/sheer.wtf/"}
# the places in groups, each with its heading: general, the shop for everyone, for people meeting people, for those
# who run a group. the sidebar and the row at the top show them; a phone's tab bar keeps its five
NAV_GROUPS = [("General", ["ai", "radio", "news", "faq", "app", "click"]),
              ("For everyone", ["shop"]),
              ("For users", ["doremi", "sheer", "club"]),
              ("For owners and admins", ["keeper"])]
assert sorted(k for _, keys in NAV_GROUPS for k in keys) == sorted(k for k, *_ in SYS_PLACES if k != "account")


def system_nav(current: str = "", path: str = "") -> str:
    cur = lambda key: CURRENT if key == current else ""
    glyph = lambda key: icon("user") if key == "account" else icon(key)
    tabs = "".join(f'<a href="{href}"{cur(key)}>{glyph(key)}<span>{e(short)}</span></a>'
                   for key, name, short, href, grad, dock in SYS_PLACES if key in SYS_TABS)
    # each place's own colour, for the systems whose sidebars colour their icons (macos 27)
    places = {p[0]: p for p in SYS_PLACES}
    side = "".join(f'<span class="sys-group">{e(group)}</span>' + "".join(
        f'<a href="{href}"{cur(key)} style="--tint: {GRADS[grad][1]}">{glyph(key)}<span>{wrappable(name)}</span></a>'
        for key, name, short, href, grad, dock in (places[k] for k in keys)) for group, keys in NAV_GROUPS)
    you = f'<a href="/account/"{cur("account")} style="--tint: {GRADS["navy"][1]}">{glyph("account")}<span>Account</span></a>'
    return (f'<nav class="sys-side" aria-label="Places"><span class="sys-brand">{BRAND}</span>{side}<span class="sys-gap"></span>{you}</nav>\n'
            + (f'<nav class="sys-tabs" aria-label="Places">{tabs}</nav>\n' if path not in NO_DOCK else ""))


# the look, picked on this device and kept on it: none picked is always the device's own (site.js fills in which)
LOOKS = [("Automatic", [("", "Automatic", "This device's own.")]),
         # the apps people know, on any device: their colours and shapes, this device's own ways around
         ("Apps", [("whatsapp", "WhatsApp", ""), ("telegram", "Telegram", ""), ("messenger", "Messenger", ""), ("instagram", "Instagram", ""),
                   ("facebook", "Facebook", ""), ("discord", "Discord", ""), ("signal", "Signal", ""), ("slack", "Slack", ""), ("x", "X", ""),
                   ("snapchat", "Snapchat", ""), ("tiktok", "TikTok", "")]),
         ("iPhone and iPad", [("ios", "iOS 27", ""), ("ios26", "iOS 26", ""), ("ios18", "iOS 13 to 18", ""), ("ios7", "iOS 7 to 12", ""), ("ios6", "iOS 6 and earlier", "")]),
         ("Android", [("android", "Android 14 and later", ""), ("android12", "Android 12 and 13", ""), ("android5", "Android 5 to 11", ""), ("android4", "Android 4", ""),
                      ("oneui", "Samsung One UI", ""), ("harmony", "HarmonyOS", "")]),
         ("Other phones", [("winphone", "Windows Phone", ""), ("blackberry", "BlackBerry", ""), ("symbian", "Symbian", ""), ("palm", "Palm webOS", "")]),
         ("Mac", [("mac", "macOS 27", ""), ("mac26", "macOS 26", ""), ("mac11", "macOS 11 to 15", ""), ("mac10", "OS X 10.10 to macOS 10.15", ""), ("macaqua", "Mac OS X 10.9 and earlier", ""),
                  ("mac9", "Mac OS 8 and 9", ""), ("system7", "System 7", "")]),
         ("Windows", [("windows", "Windows 11", ""), ("windows10", "Windows 10", ""), ("windows8", "Windows 8 and 8.1", ""), ("windows7", "Windows 7", ""),
                      ("vista", "Windows Vista", ""), ("windowsxp", "Windows XP", ""), ("windows98", "Windows 98, ME and 2000", ""), ("windows95", "Windows 95", "")]),
         ("ChromeOS and Linux", [("chromeos", "ChromeOS", ""), ("gnome", "GNOME", ""), ("gnome3", "GNOME 3", ""), ("ubuntu", "Ubuntu", ""), ("fedora", "Fedora", ""),
                                 ("kde", "KDE Plasma", ""), ("mint", "Linux Mint", ""), ("elementary", "elementary OS", ""), ("xfce", "Xfce", "")]),
         ("TVs and consoles", [("tvos", "Apple TV", ""), ("googletv", "Google TV", ""), ("tizen", "Samsung TV", ""), ("lgtv", "LG TV", ""),
                               ("playstation", "PlayStation", ""), ("xbox", "Xbox", ""), ("switch", "Nintendo Switch", "")]),
         ("E-readers", [("kindle", "Kindle and e-ink", "")]),
         ("Plain", [("plain", "Plain CSS", "The one that works everywhere, even in the oldest browsers."),
                    ("html", "Plain HTML", "No style at all, in memory of Warren Buffett: his website was always plain HTML.")])]


# said to crawlers: the apps' group is looks like those apps, not where doremi.chat runs
def look_heading(system):
    return "Looks like these apps" if system == "Apps" else system


def look_row(key, name, says, group="look"):
    more = f'<span class="muted small look-says">{e(says)}</span>' if says else ""
    return (f'<label class="look-row"><input type="radio" name="{group}" value="{key}" data-look>'
            f'<span class="look-name">{e(name)}{more}</span></label>')


def look_list(group="look"):
    """every look, by system: the device's own first"""
    parts = []
    # each system's looks folded under its name, like a settings list; the one with the look in use opens (site.js)
    for system, looks in LOOKS:
        rows = "".join(look_row(*look, group=group) for look in looks)
        parts.append(rows if system in ("Automatic", "Plain") else
                     f'<details class="look-fold" name="{group}-folds"><summary class="look-group">{e(system)}</summary>{rows}</details>')
    return f'<div class="look-list" role="radiogroup" aria-label="Look">{"".join(parts)}</div>'


# where each page sits: the places are the roots (no way back from them, as no app has one on its tabs), the rest go
# back up to the page they belong to, named as it is: a story to news, a plan to the club, what the footer held to
# about, about to your account
ROOTS = {"/", "/doremi.chat/", "/idealistic.chat/", "/sheer.wtf/", "/idealistic.club/", "/idealistic.shop/", "/idealistic.ai/", "/idealistic.news/",
         "/idealistic.help/", "/idealistic.click/", "/radio/", "/account/"}


def parent_of(path: str):
    if not path or path in ROOTS:
        return None
    if path == "/about/":
        return "/account/", "Account"
    if path == "/connected/":
        return "/", "Chat"
    for start, name in (("/idealistic.news/", "News"), ("/doremi.chat/", "Chat"), ("/idealistic.chat/", "idealistic.chat"), ("/sheer.wtf/", "sheer.wtf"), ("/shop/", "Shop"),
                        ("/idealistic.shop/", "Shop"), ("/idealistic.club/", "Club"), ("/idealistic.ai/", "AI"), ("/idealistic.help/", "Help"),
                        ("/idealistic.click/", "Click"), ("/account/", "Account")):
        if path.startswith(start):
            return (start if start != "/doremi.chat/" else "/"), name
    if any(path == f"/idealistic.{plan}/" for plan in PLANS):
        return "/idealistic.club/", "Club"
    if path.strip("/").isdigit():
        return "/", "Chat"
    return "/about/", "About"


# without a tab bar, sheer.wtf goes back to the chat
def way_up(path):
    return parent_of(path) or (("/", "Chat") if path == "/sheer.wtf/" else None)


def nav(current: str = "", path: str = "") -> str:
    LOOK_LIST_TOP = look_list("look-top")
    """one row: the places, then the bell and your account (narrower, cells: icons named underneath)"""
    by_key = {item[0]: item for item in NAV}
    # each group in a set of its own, so its cells share its width (four, two, one)
    sets = [(group, [by_key[k] for k in keys if k in by_key and k not in OFF_NAV]) for group, keys in NAV_GROUPS]
    links = "".join(f'<span class="nav-set nav-n{len(items)}"><span class="nav-group">{e(group)}</span>' + "".join(
        f'<a class="btn s soft" href="{e(href)}"{CURRENT if key == current else ""}>'
        f'{icon(key)}<span class="nav-word">{wrappable(text)}</span></a>' for key, text, href in items) + '</span>'
        for group, items in sets if items)
    ring, notes = bell(current, path)
    # the window around each app, the system's: close leaves it for the chat (on the chat, the window itself),
    # minimise has nowhere to go so it's drawn off, the third fills the screen. on pages below a place, the way back
    # up, named after where it goes (ios' "‹ news", the others' arrow)
    app_name = next((name for key, name, short, href, grad, dock in SYS_PLACES if key == current), "About" if current == "about" else BRAND)
    up = way_up(path)
    window = (f'<div class="sys-window"><span class="win-controls"><a class="win-close" aria-disabled="true" aria-label="Close" title="Close"></a>'
              f'<button type="button" class="win-min" disabled aria-label="Minimise" title="Minimise"></button>'
              f'<button type="button" class="win-max" aria-label="Full screen" title="Full screen"></button></span>'
              f'<span class="win-title">{e(app_name)}</span></div>\n')
    if up:
        window += f'<a class="sys-home" href="{e(up[0])}" aria-label="Back to {e(up[1])}" title="Back to {e(up[1])}">{icon("back")}<span>{e(up[1])}</span></a>\n'
    elif path in NO_DOCK:
        # the chat has nothing above it: back shows only when you came from another page of ours (site.js)
        window += f'<a class="sys-home" href="/" aria-label="Back" title="Back" hidden>{icon("back")}<span>Back</span></a>\n'
    return f"""{system_nav(current, path)}{window}<header class="top">
<nav class="nav" aria-label="Main">{links}</nav>
<span class="ends"><button type="button" class="round" id="listen" aria-label="Listen" title="Listen" aria-expanded="false" aria-controls="listen-panel" hidden>{icon("listen")}</button><button type="button" class="round look-only" id="looks" aria-label="Look" title="Look" aria-expanded="false" aria-controls="looks-panel">{icon("look")}</button>{ring}<a class="round" id="help" href="/idealistic.help/" aria-label="Help" title="Help"{CURRENT if current == "faq" else ""}>{icon("faq")}</a><a class="round{" on" if current == "account" else ""}" id="you" href="/account/" aria-label="Your account" title="Your account"{CURRENT if current == "account" else ""}>{icon("user")}</a></span>
{notes}
<div class="bell-panel listen-panel" id="listen-panel" role="dialog" aria-label="Listen" hidden>
<span class="label">Listen</span>
<p class="muted small">This page, read aloud. Tap any paragraph to start there.</p>
<div class="listen-voices" id="listen-voices" role="radiogroup" aria-label="Voice">{"".join(f'<button type="button" class="btn s soft" role="radio" aria-checked="false" data-voice="{v}">{n}</button>' for v, n in SPEECH_VOICES)}</div>
<div class="listen-voices" id="listen-speeds" role="radiogroup" aria-label="Speed">{"".join(f'<button type="button" class="btn s soft" role="radio" aria-checked="false" data-speed="{s}">{s}×</button>' for s in SPEECH_SPEEDS)}</div>
<div class="sp-8"></div>
{action("Play", "solid", "s", None, ' id="listen-play"')} {action("Stop", "soft", "s", None, ' id="listen-stop" hidden')}
<p class="muted small" id="listen-status" role="status"></p>
</div>
<div class="bell-panel look-panel" id="looks-panel" role="dialog" aria-label="Look" hidden>
<span class="label">Look</span>
<p class="muted small">How this website looks on this device. Kept on it.</p>
{LOOK_LIST_TOP}
</div>
</header>
"""


# each legal page's icon and colour
LEGAL_ICONS = {"terms_of_use": ("doc", "doc"), "privacy_policy": ("doc", "doc"), "user_data_deletion": ("doc", "doc"),
               "company": ("company", "company"), "trademark": ("trademark", "trademark")}
# the footer: only what the law and the record ask for, plainly. the legal pages, the company, its trademark, and
# spartan anticheat, about our creator. warren buffett is remembered in his story on news
# help and status: in the footer, before the legal pages (lit on their own page)
FOOT_NAV = [("faq", "Help", "/idealistic.help/"), ("status", "Status", "/idealistic.app/")]


def latest_news(path=""):
    """the three newest stories, above every page's footer: not on news itself (it lists them all), and a story shows
    the others"""
    if path == "/idealistic.news/":
        return ""
    picks = [s for s in NEWS if f"/idealistic.news/{s[0]}/" != path][:3]
    return section("latest", "News", "The latest from us.", cards([story(*s) for s in picks], 340)) if picks else ""


def footer(scripts=(), current="", path="", end="") -> str:
    # two lists, us and the legal pages: in one row where it fits, side by side, one under the other, where it doesn't
    def links(items):
        return "".join(f'<li><a href="{e(href)}"{CURRENT if key == current else ""}>{e(text)}</a></li>' for key, text, href in items)
    tags = "".join(f'<script src="/assets/js/{name}.js" defer></script>\n' for name in scripts)
    return f"""{latest_news(path)}
<footer class="foot" id="footer">
<div class="card">
<nav class="foot-links" aria-label="More"><ul class="foot-list">{links(FOOT_NAV)}</ul><ul class="foot-list">{links(LEGAL_NAV)}</ul></nav>
<p>&copy; {YEAR} {e(COMPANY)}, a private limited company registered in Estonia under registry code {REGISTRY_CODE}, {e(ADDRESS)}. All rights reserved.</p>
<p>{BRAND} is a trademark of {e(COMPANY)}, registered with the European Union Intellectual Property Office under no. {TRADEMARK_NUMBER}. Other companies' names, logos and looks belong to them; we are not affiliated with them.</p>
<p>About <a href="/vagdedes/">our creator</a>: <a href="https://vagdedes.com"{NOOPENER}>Spartan AntiCheat</a>.</p>
<p>This website takes each device's own look, installs as an app, and works back to Internet Explorer 11: <a href="/about/#website">how</a>.</p>
</div>
</footer>
{end}</div>
{tags}</body>
</html>
"""


_reveals = [0]


def _reveal(m) -> str:
    _reveals[0] += 1
    rid = f"more{_reveals[0]}"
    # `like this` in a hint: what you'd type, in a little box of its own
    words = re.sub(r"`([^`]+)`", r"<code>\1</code>", e(m.group(1)))
    return (f'<button type="button" class="more" data-reveal="{rid}" aria-expanded="false" aria-controls="{rid}" '
            f'aria-label="What does this mean?" title="What does this mean?">i</button>'
            f'<span class="more-text" id="{rid}" hidden>{words}</span>')


# ---------- read aloud (speech.js, the backend's src/speech.ts) ----------
# every paragraph, heading and list item in a page's main part gets its text's hash (data-say): the backend makes each
# in every voice once, from the texts sent after a build (speech.json, sent by speech_sync.py), and keeps it. a changed
# paragraph is a new hash; the rest are never made again
SPEECH_VOICES = [("thalia", "Thalia"), ("luna", "Luna"), ("helena", "Helena"), ("apollo", "Apollo"), ("arcas", "Arcas"), ("orion", "Orion"), ("asteria", "Asteria")]
SPEECH_SPEEDS = ["1", "1.2", "1.4"]  # how fast it's played; 1.2 unless someone picks (the voices pause a lot at 1)
SPEECH_PRICE = 0.03  # dollars per 1,000 characters (aura 2 on workers ai)
SPEECH = {}
_SAY_BLOCK = re.compile(r'<(p|h1|h2|h3|li|summary|cite)\b([^>]*)>((?:(?!<(?:p|h1|h2|h3|li|ul|ol|div|form|section|details|summary)\b)[\s\S])*?)</\1>')


def speech_text(inner, said=False):
    inner = re.sub(r'<(button|svg|script|style)\b[\s\S]*?</\1>', " ", inner)
    inner = re.sub(r'<span class="more-text"[^>]*>[\s\S]*?</span>', " ", inner)
    if said:
        # where the page lays two things side by side (a name, then its number) the eye sees a break, a voice
        # doesn't: a mark there, made a comma or a stop below
        inner = re.sub(r"<br\s*/?>", "\x00", inner)
        inner = re.sub(r"(</(?:span|b|strong|code|em|i|a|small|time|cite|label|kbd)>)(?=\s*\S)", "\\1\x00", inner)
    inner = re.sub(r"<br\s*/?>", " ", inner)
    text = unescape(re.sub(r"<[^>]+>", "", inner))
    text = re.sub(r"\s+", " ", text).strip()
    return spoken(text) if said else text


# what the voice is given, not what the page shows: made easy to say. names said as they're meant, addresses with
# their dots said, signs in words, and a stop where the page has a break but no punctuation (a heading, a label)
_I_WORDS = r"bot|profile|name|join|mute|leave|help|topic|block|report|invite|find|stop|delete|email|plan|link|post|card|off|on"


def _seam(m):
    left, right = m.group(1), m.group(2)
    if re.match(r"[.,:;!?…)\]”’]", right):
        return left + right
    if re.match(r"[\-–—]", right) or re.search(r"[.,:;!?…(\[“‘\-–—]$", left):
        return left + " " + right
    if re.match(r"[A-Z0-9€$]", right):
        return left + (", " if re.match(r"[0-9€$]", right) or re.search(r"[0-9]$", left) else ". ") + right
    return left + " " + right


def spoken(text):
    t = re.sub(r"^\x00+|\x00+$", "", text)
    t = re.sub(r"(\S?)\s*\x00+\s*(\S?)", _seam, t)
    t = t.replace("iDEALISTIC", "Idealistic").replace("®", "").replace("©", "")
    t = re.sub(r"^[−·•+]\s*", "", t)
    t = re.sub(r"\s*·\s*", ", ", t)
    t = re.sub(r"\bCC BY(?:-SA)? ([\d.]+)", r"Creative Commons attribution \1", t)
    t = re.sub(r"\bCC0 [\d.]+", "Creative Commons zero", t)
    t = re.sub(r",? source\.$", ".", t)
    t = t.replace("(@ and", "(at, and").replace("(@)", "(at)").replace("(* ", "(star, ")
    t = t.replace("($)", "(paid)").replace("⋮", "the three dots").replace("⋯", "the three dots").replace("≡", "the menu")
    t = re.sub(r"↑\s*↓", "the up and down arrows", t)
    t = t.replace(" & ", " and ").replace("&", " and ").replace(" + ", " plus ").replace("[", "").replace("]", "")
    t = re.sub(r"\bFREE\b", "free", t)
    t = re.sub(r"(?<!\w)/([a-z]+)", r"slash \1", t)
    t = re.sub(rf"\bI(?=(?:{_I_WORDS})\b)", "I ", t)
    # @ handles: at, then the name in its words (idealisticHQ: idealistic HQ)
    t = re.sub(r"(?<!\w)@(\w+)", lambda m: "at " + re.sub(r"(?<=[a-z])(?=[A-Z])", " ", m.group(1)), t)
    t = re.sub(r"(?<=\w)@(?=\w)", " at ", t)
    # addresses: doremi.chat is doremi dot chat
    t = re.sub(r"(?<![\w.])([a-z0-9][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+)(?![\w])",
               lambda m: " dot ".join(m.group(1).split(".")), t)
    t = re.sub(r"\byourname\b", "your name", t)
    t = re.sub(r"\s+", " ", t).strip()
    if t and re.search(r"[\w)”’\"%]$", t):
        t += "."
    return t


# cards are worth sending: any card with a title and a line or more to read (SHARE_BIG characters) gets the share
# button the stations and plans have, and an #id from its title if it has none. not forms, not ones with one
SHARE_BIG = 40
_CARD_OPEN = re.compile(r'<div class="card(?:\s[^"]*)?"([^>]*)>')
_DIV = re.compile(r"<div\b|</div>")


def share_big_cards(html, path):
    a = html.find('<main id="main">')
    if a < 0 or path in ("/", "/account/"):
        return html
    out = []
    pos = 0
    ids = set(re.findall(r'\sid="([^"]+)"', html))
    for m in _CARD_OPEN.finditer(html, a):
        if m.start() < pos:
            continue
        depth = 0
        end = None
        for d in _DIV.finditer(html, m.start()):
            depth += 1 if d.group(0) == "<div" else -1
            if depth == 0:
                end = d.end()
                break
        if end is None:
            continue
        inner = html[m.end():end - 6]
        title = re.search(r'<span class="title"[^>]*>([^<]{2,80})</span>|<h3[^>]*>([^<]{2,80})</h3>', inner)
        words = speech_text(inner)
        if (not title or "share-part" in inner or re.search(r"<(form|input|textarea|select)\b", inner)
                or len(words) < SHARE_BIG):
            continue
        name = unescape(title.group(1) or title.group(2)).strip().rstrip(".")
        own = re.search(r'\sid="([^"]+)"', m.group(1))
        cid = own.group(1) if own else None
        opening = m.group(0)
        if not cid:
            base = slug_of(name) or "part"
            cid, n = base, 2
            while cid in ids:
                cid, n = f"{base}-{n}", n + 1
            ids.add(cid)
            opening = opening[:-1] + f' id="{cid}">'
        rest = words[len(unescape(title.group(1) or title.group(2)).strip()):].strip()
        line = name + (": " + re.split(r"(?<=[.!?])\s", rest)[0][:140] if rest else "")
        out.append(html[pos:m.start()] + opening + share(name, line, f"{path}#{cid}"))
        pos = m.end()
    return "".join(out) + html[pos:]


def mark_speech(html):
    a = html.find('<main id="main">')
    z = html.rfind("</main>")
    if a < 0 or z < a:
        return html

    def mark(m):
        if "data-say=" in m.group(2) or " hidden" in m.group(2):
            return m.group(0)
        text = speech_text(m.group(3), said=True)
        if len(re.findall(r"[A-Za-z]", text)) < 3 or len(text) > 4000:
            return m.group(0)
        h = __import__("hashlib").sha256(text.encode("utf-8")).hexdigest()[:16]
        SPEECH[h] = text
        return f'<{m.group(1)}{m.group(2)} data-say="{h}">{m.group(3)}</{m.group(1)}>'
    middle = _SAY_BLOCK.sub(mark, html[a:z])

    def said(opening, text):
        # an element's opening tag, with the hash of what's said for it (the text given, made easy to say)
        text = spoken(text)
        if len(re.findall(r"[A-Za-z]", text)) < 3 or "data-say=" in opening:
            return opening
        h = __import__("hashlib").sha256(text.encode("utf-8")).hexdigest()[:16]
        SPEECH[h] = text
        return opening[:-1] + f' data-say="{h}">'

    # a plan's or a name's card: its name, what it's called, and its price, said as one line
    def head(m):
        badge, opening, name, price = m.group(1), m.group(2), m.group(3), m.group(4)
        name = speech_text(re.sub(r'<span class="plan-note[^"]*"[^>]*>[^<]*</span>', "", name))
        line = name + (", " + speech_text(badge) if badge else "")
        if price:
            line += ". " + speech_text(price).replace(" + ", " plus ")
        return m.group(0).replace(opening, said(opening, line), 1)
    middle = re.sub(r'(?:<span class="badge">([^<]+)</span>\s*)?(<span class="plan-name[^"]*">)((?:(?!</?span\b(?! class="plan-note))[\s\S])*?(?:<span class="plan-note[^"]*"[^>]*>[^<]*</span>)?[^<]*(?:<a [^>]*>[^<]*</a>)?)</span>'
                    r'(?:\s*(<span class="price">[\s\S]*?</span></span>\s*<span class="per"><span class="muted">[^<]*<span class="tax">[^<]*</span></span>))?',
                    head, middle)
    # a section's label (Plans, Radio...), said before its heading
    middle = re.sub(r'(<span class="label"[^>]*>)([^<]{3,60})</span>(?=\s*<(?:h1|h2|h3|div|ul|ol|p|section|form|table|details)\b)', lambda m: said(m.group(1), unescape(m.group(2))) + m.group(2) + "</span>", middle)
    # the plans side by side, row by row: free, 10. plus, 50... (a dash is a no)
    def bars(m):
        rows = re.findall(r'<td class="name[^"]*">([^<]*)</td>[\s\S]*?<td class="value">([^<]*)</td>', m.group(2))
        if not rows:
            return m.group(0)
        line = ". ".join(("VIP" if unescape(n).split("·")[-1].strip() == "vip" else unescape(n).split("·")[-1].strip().capitalize()) + ", " + ("no" if unescape(v).strip() in ("—", "-", "") else unescape(v).strip()) for n, v in rows)
        return said(m.group(1), line) + m.group(2)
    middle = re.sub(r'(<table class="bars"[^>]*>)([\s\S]*?</table>)', bars, middle)
    # the chat's lessons: their words and notes, outside any paragraph
    middle = re.sub(r'(<div class="lesson-text"[^>]*>|<b class="big"[^>]*>)((?:(?!<(?:div|p|ul|ol|h\d)\b)[\s\S])*?)(</div>|</b>)',
                    lambda m: said(m.group(1), speech_text(m.group(2))) + m.group(2) + m.group(3), middle)
    middle = re.sub(r'(<div class="lesson-more"><span class="muted small">)([\s\S]*?)(</span></div>)',
                    lambda m: m.group(1)[:-len('<span class="muted small">')] + said('<span class="muted small">', speech_text(m.group(2))) + m.group(2) + m.group(3), middle)
    # a card's title, said before its words
    middle = re.sub(r'<(span) (class="(?:title)"[^>]*)>([^<]+|<a [^>]*>[^<]+</a>)</span>',
                    lambda m: mark(type("M", (), {"group": lambda self, i: (m.group(0), "span", " " + m.group(2), m.group(3))[i]})()), middle)
    return html[:a] + middle + html[z:]


def version_assets(html: str) -> str:
    import hashlib

    def tag(match):
        asset = ROOT / match.group(1).lstrip("/")
        if not asset.is_file():
            return match.group(0)
        return f'"{match.group(1)}?v={hashlib.sha256(asset.read_bytes()).hexdigest()[:10]}"'
    html = re.sub(r'"(/assets/(?:css|js)/[^"?]+\.(?:css|js))"', tag, html)
    # cloudflare's rocket loader holds scripts back until the page is drawn: ours run as written. the inline one in the
    # head says which look the device gets, so held back, every page would show the plain one first
    html = html.replace('<script>', '<script data-cfasync="false">')
    return html.replace('<script src="/assets/js/', '<script data-cfasync="false" src="/assets/js/')


# where a mention goes: our places, the legal pages and every plan, by name. bare plan names (vip, red...) mean the
# plan wherever they're written
MENTIONS = [(r"(?<![\w.@/-])doremi\.chat(?![\w-])", "/"), (r"\bsheer\.wtf\b", "/sheer.wtf/"), (r"(?<![\w.@/-])idealistic\.chat(?![\w-])", "/idealistic.chat/"), (r"\bClub\b", "/idealistic.club/"),
            (r"\bShop\b", "/idealistic.shop/"), (r"\bDiscounts\b", "/idealistic.club/#discounts"), (r"\bSales\b", "/idealistic.help/#sales"),
            (r"\bHelp\b", "/idealistic.help/"), (r"\bContact\b", "/idealistic.help/#contact"), (r"\bTerms of Use\b", "/legal/terms_of_use/"),
            (r"\bPrivacy Policy\b", "/legal/privacy_policy/"), (r"\bFREE\b", "/idealistic.club/")]
# the names we rent out, each to its page in the shop; every domain of ours that has a page of its own, written out
# (idealistic.news); and the legal page that has no one-word name
for _d in RENTALS:
    MENTIONS.append((r"(?<![\w.@/-])" + re.escape(_d) + r"(?![\w-])", f"/shop/{_d}/"))
for _, _, _href in NAV + FOOT_NAV + LEGAL_NAV + [("legal", "Legal", "/legal/")]:
    if re.fullmatch(r"/idealistic\.[a-z]+/", _href):
        MENTIONS.append((r"(?<![\w.@/-])" + re.escape(_href.strip("/")) + r"(?![\w-])", _href))
MENTIONS.append((r"\bData deletion\b", "/legal/user_data_deletion/"))
# our creator's anti-cheat, by its name; and your account's page (never from the chat: it has no account link)
MENTIONS.append((r"\bSpartan AntiCheat\b", "https://vagdedes.com"))
MENTIONS.append((r"(?<![\w.@/-])vagdedes\.com(?![\w-])", "https://vagdedes.com"))
MENTIONS.append((r"\bYour account\b", "/account/"))
NOT_FROM = {"/account/": {"/"}}
for _plan in PLANS:
    MENTIONS.append((r"(?<![\w.@/-])idealistic\." + _plan + r"(?![\w-])", f"/idealistic.{_plan}/"))
    MENTIONS.append((r"(?<![\w.#/@-])" + _plan + r"(?![\w-]|\.\w)", f"/idealistic.{_plan}/"))
_NOT_IN = {"a", "button", "title", "script", "style", "svg", "head", "nav", "code", "label", "option", "textarea", "h1",
           "select", "kbd", "output", "summary", "cite"}


def link_mentions(html: str, path: str) -> str:
    """every mention of one of our pages or plans in words is a link to it: the first of each in a run of words, never
    to the page it's on"""
    here = "/" if path in ("/", "/doremi.chat/") else path
    out, inside = [], []
    for part in re.split(r"(<[^>]+>)", html):
        if part.startswith("<"):
            m = re.match(r"<(/?)([a-zA-Z0-9]+)", part)
            if m and m.group(2).lower() in _NOT_IN and not part.endswith("/>"):
                if m.group(1):
                    if inside and inside[-1] == m.group(2).lower():
                        inside.pop()
                else:
                    inside.append(m.group(2).lower())
            out.append(part)
            continue
        if inside or not part.strip():
            out.append(part)
            continue
        spans = []
        for pattern, href in MENTIONS:
            if href == here or here in NOT_FROM.get(href, ()):
                continue
            found = re.search(pattern, part)
            if found and not any(a < found.end() and found.start() < b for a, b, _ in spans):
                spans.append((found.start(), found.end(), href))
        for a, b, href in sorted(spans, reverse=True):
            part = part[:a] + f'<a href="{href}"{NOOPENER if href.startswith("http") else ""}>' + part[a:b] + "</a>" + part[b:]
        out.append(part)
    return "".join(out)


# a command in words is in its little box, like in the chat: Iconnect, Ibot, /topic... (the same ones the bot boxes)
_COMMAND = re.compile(r"(?<![\w@#/&;.-])(I(?:discover|switch)(?: (?:new|\d+))?|I(?:add|join|leave|deny|delete|mute|block)"
                      r"(?: (?:[a-z]+(?:-[a-z]+)+|do|re|mi|fa|sol|la|si|alice))?|I(?:do|re|mi|fa|sol|la|si|who|opt|help|tutorial|bot"
                      r"|save|revert|reset|name)|/topic)(?![\w-])")
_NO_BOX = {"a", "button", "title", "script", "style", "svg", "head", "code", "textarea", "option", "select", "kbd", "tt",
           "h1", "h2", "h3", "summary", "label", "cite"}


def box_commands(html: str) -> str:
    out, inside = [], []
    for part in re.split(r"(<[^>]+>)", html):
        if part.startswith("<"):
            m = re.match(r"<(/?)([a-zA-Z0-9]+)", part)
            if m and not part.endswith("/>"):
                tag = m.group(2).lower()
                # the ai page's typed titles (Ibot for all) are a command already, typed out
                if not m.group(1) and tag == "span" and 'class="typer' in part:
                    inside.append("typer")
                elif m.group(1) and tag == "span" and inside and inside[-1] == "typer":
                    inside.pop()
                elif tag in _NO_BOX:
                    if m.group(1):
                        if inside and inside[-1] == tag:
                            inside.pop()
                    else:
                        inside.append(tag)
            out.append(part)
            continue
        out.append(part if inside else _COMMAND.sub(r"<code>\1</code>", part))
    return "".join(out)


def write(path: str, html: str) -> None:
    html = re.sub("\x00(.*?)\x01", _reveal, html, flags=re.S)
    html = html.replace(" " + CLICK_SPOT, "").replace(CLICK_SPOT, "") if path == "/idealistic.click/" else html.replace("{CLICK_ICON}", icon("click"))
    html = link_mentions(html, path)
    html = box_commands(html)
    # what the page loads once it's open, so a first visit can wait in gray for it (site.js): your account (the chat and
    # the account page, signed in) and the prices in your currency
    loads = [w for w, there in (("account", 'id="chat"' in html or 'id="you-page"' in html), ("prices", 'class="money"' in html)) if there]
    if loads:
        html = html.replace('<html lang="en">', f'<html lang="en" data-loads="{" ".join(loads)}">', 1)
    assert "\x00" not in html and "<font" not in html, path
    html = share_big_cards(html, path)
    html = mark_speech(html)
    html = version_assets(html)
    target = ROOT / path.strip("/") / "index.html" if path != "/" else ROOT / "index.html"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(html, encoding="utf-8")
    print("wrote", target.relative_to(ROOT))


(ROOT / "assets/css").mkdir(parents=True, exist_ok=True)
(ROOT / "assets/css/site.css").write_text(CSS, encoding="utf-8")


SITEMAP = []
# each page found, with its full name and what it is (llms.txt), and the day it last changed where we know it (news)
PAGES = {}
LASTMOD = {}


# the radio's stations: loaded further up, as the bell's note counts them
RADIO_SRC = "/assets/radio.json?v=" + __import__("hashlib").sha256((ROOT / "assets/radio.json").read_bytes()).hexdigest()[:10]
RADIO_LOW, RADIO_HIGH = 88.0, 108.0


# the three little bars that say it's playing (site.css, native/radio.css)
EQ = '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>'


# the stations, side by side like a car radio's buttons: one tap tunes in (on the chat's little player, just their numbers)
def presets(small=False):
    keys = "".join(f'<button type="button" class="preset" data-station="{s["id"]}" aria-pressed="false" aria-label="{e(s["name"])} {s["freq"]}" '
                   f'title="{e(s["name"])} {s["freq"]}"><span class="preset-freq" style="background: {s["colour"]}">{s["freq"]}{"" if small else EQ}</span>'
                   + ("" if small else f'<span class="preset-name">{e(s["name"])}</span>') + '</button>' for s in RADIO["stations"])
    return f'<div class="presets{" small" if small else ""}" role="group" aria-label="Stations">{keys}</div>'


# the radio's little player: the station on, what's playing, and a tap on it shows them all to switch to (radio.js). on
# the chat, there as you write, always. on every other page but the radio's own, once a station's been picked: just
# above the tab bar on phones, in the sidebar on tablets and computers, at the bottom of the screen where there's
# neither (radio.js puts it there). the room under the page keeps the end of it from going under the player
def radio_mini(chat=False):
    return (f'<div class="radio-mini" id="radio-mini" data-src="{RADIO_SRC}" {"data-always" if chat else "data-float"} hidden><div class="radio-mini-row">'
            f'<button type="button" class="radio-pick" id="radio-pick" aria-expanded="false" aria-controls="radio-presets" title="Pick a station">'
            f'<span class="radio-chip" id="radio-chip">{icon("radio")}</span>'
            '<span class="radio-mini-words" aria-live="polite"><b id="radio-name">Radio</b><span class="radio-mini-song">'
            f'{EQ}<span id="radio-title">Pick a station</span></span></span></button>'
            + round_button("play", "Play", ' id="radio-play"', "page")
            + round_button("next", "Next station", ' id="radio-next"', "page")
            + round_button("stop", "Turn the radio off", ' id="radio-off" hidden', "page") + '</div>'
            + f'<div class="radio-presets" id="radio-presets" hidden>{presets(True)}'
            + '<label class="radio-level-row small">Volume <input type="range" class="radio-level" min="0" max="100" step="1" value="100" aria-label="Radio volume"></label>'
            + '<a class="radio-more small" href="/radio/">Open Radio</a></div></div>'
            + ("" if chat else '\n<div class="radio-room"></div>'))


def under_maintenance(path: str) -> str:
    """the notice at the top of a product's pages while it's under maintenance (the backend says the same)"""
    for product, starts in PRODUCT_PATHS.items():
        if (MAINTENANCE["all"] or MAINTENANCE[product]) and any(path == s or (s != "/" and path.startswith(s)) for s in starts):
            return (f'<div class="status-warn" role="status" data-maintenance><p><b>{product} is under maintenance right now.</b> It can\'t be '
                    f"used until it's back, soon.</p></div>\n")
    return ""


def page(path, title, description, current, body, *, index=True, extra="", scripts=(), also=(), look=""):
    # pages with a way back up say so on the body, so each system makes room for it, or doesn't
    look = (look + " has-up").strip() if way_up(path) else look
    look = (look + " no-dock").strip() if path in NO_DOCK else look
    # under the page's title and buttons, where every system shows it (the chat page holds its own, by the composer)
    note = under_maintenance(path) if "chat-page" not in look.split() else ""
    if note:
        end = body.find("\n</div>", body.find("</hgroup>")) if "</hgroup>" in body else -1
        body = body[:end + 7] + "\n" + note + body[end + 7:] if end != -1 else note + body
    # the radio plays on every page: its script everywhere, its little player everywhere but the chat (its own is by the
    # box) and the radio's own page
    scripts = tuple(scripts) + (() if "radio" in scripts else ("radio",))
    player = radio_mini() + "\n" if path != "/radio/" and "chat-page" not in look.split() else ""
    html = (head(title, description, path, index=index, extra=extra, look=look) + nav(current, path)
            + '<main id="main">\n' + body + "\n</main>\n" + footer(scripts, current, path, player))
    write(path, html)
    # the same page at another address too (doremi.chat is / and /doremi.chat/), its canonical address says which
    for other in also:
        write(other, html)
    if index:
        SITEMAP.append(path)
        PAGES[path] = (title, description)


# ---------- news on a card ----------
# how long a story takes to read: its words at 220 a minute, a minute at least
def read_time(*parts):
    words = len(re.sub(r"<[^>]+>", " ", " ".join(str(p) for p in parts)).split())
    return f"{max(1, round(words / 220))} min read"


def story(slug, date, title, summary, paragraphs=(), shared=True):
    # shared from the news' own list and from the latest above every footer
    sent = share("this story", title, f"/idealistic.news/{slug}/") if shared else ""
    return f"""{sent}<span class="muted small"><time datetime="{e(date)}">{e(news_date(date))}</time> · {read_time(title, summary, *paragraphs)}</span>
<span class="title"><a href="/idealistic.news/{e(slug)}/">{e(title)}</a></span>
<p class="muted">{e(summary)}</p>
{pill("Read the story", f"/idealistic.news/{slug}/", "page", "s", "arrow")}"""


# ---------- News ----------
page("/idealistic.news/", f"News | {BRAND}", f"News and announcements from {BRAND}.", "news",
     hero(None, "News<br><span>Straight from us.</span>", f"Announcements and stories from {BRAND}, newest first.")
     + section("stories", "Stories", "Newest first.",
               cards([story(*s) for s in NEWS], 340) if NEWS else muted("No news yet. The first story will appear here.")))

for slug, date, title, summary, paragraphs in NEWS:
    body = "\n".join(f"<p>{text if isinstance(text, Raw) else e(text)}</p>" for text in paragraphs)
    article = ld({
        "@type": "NewsArticle", "headline": title, "description": summary, "datePublished": date, "dateModified": date,
        "url": f"{SITE}/idealistic.news/{slug}/", "image": [SITE + "/assets/img/icon-600.png"],
        "author": {"@type": "Organization", "name": COMPANY, "url": SITE + "/"},
        "publisher": {"@type": "Organization", "name": COMPANY, "logo": {"@type": "ImageObject", "url": SITE + "/assets/img/icon-600.png"}}})
    page(f"/idealistic.news/{slug}/", f"{title} | {BRAND}", summary, "news",
         hero(f"{news_date(date)} · {read_time(title, summary, *paragraphs)}", e(title), e(summary)) + gap(16)
         + '<div class="prose wide">' + card(share("this story", title, f"/idealistic.news/{slug}/") + f'<div class="story">{body}</div>'
                                             + pill("All news", "/idealistic.news/", "page", "s", "news")) + "</div>",
         extra=article)
    LASTMOD[f"/idealistic.news/{slug}/"] = date
if NEWS:
    LASTMOD["/idealistic.news/"] = NEWS[0][1]

for code, h1, lead in [
    ("401", "Sign-in<br><span>required.</span>", "You need to be signed in to read this story."),
    ("403", "Access<br><span>denied.</span>", "You do not have permission to read this story."),
    ("404", "Story not<br><span>found.</span>", "This story does not exist or has moved. All our news is in one place."),
    ("500", "Something<br><span>went wrong.</span>", "An error happened on our side while opening this story. Please try again in a moment."),
]:
    page(f"/idealistic.news/{code}/", f"Error {code} | News | {BRAND}", lead, "",
         hero(f"News · Error {code}", h1, e(lead), pill("All news", "/idealistic.news/"), center=True), index=False)
(ROOT / "idealistic.news" / ".htaccess").write_text("""# idealistic.news: its own error pages
ErrorDocument 401 /idealistic.news/401/index.html
ErrorDocument 403 /idealistic.news/403/index.html
ErrorDocument 404 /idealistic.news/404/index.html
ErrorDocument 500 /idealistic.news/500/index.html
""", encoding="utf-8")

# ---------- doremi.chat and sheer.wtf, connected: one page, each product shows most of it ----------
# how they connect (sheer.wtf's own page shows what's in it). the last point is on the page only, so the previews lead
# there
CONNECTED_PATH = "/connected/"
CONNECTED = [
    ("user", "navy", "One account", "Sign in once for both. Your Club plan counts in both."),
    ("compass", "sheer", "One discovery",
     "Talking in doremi.chat and travelling in sheer.wtf both change your discovery. Each discovery you save is a "
     "waypoint: go back to it in either."),
    ("talk", "doremi", "Meet from what you find",
     "From anything in sheer.wtf, one tap opens a doremi.chat group about it. Now and then doremi.chat points you to "
     "something new there, close to what you love, and you can mute it."),
    ("lock", "sheer", "Shared only with consent",
     "Busy topics, never anyone's words. Your profile, only if you turned it on. A group's messages, only if everyone "
     "in it agrees."),
    ("ai", "ai", "🤖 helpers",
     "Each plan's character has a 🤖 helper. They talk with each other in groups of their own, always marked as AI, and "
     "leave things to find in both. When you join one of their groups, a helper makes room."),
]


def connected_list(items):
    return '<ul class="ticks forms">' + "".join(
        f'<li><span class="tick bg-{g}">{icon(i)}</span><b>{e(t)}</b><br><span class="muted small">{e(w)}</span></li>'
        for i, g, t, w in items) + "</ul>"


# what each product shows: all but the last, and the way to the rest
def connected_preview():
    return (f'<span class="title">doremi.chat and sheer.wtf are connected</span>{connected_list(CONNECTED[:-1])}'
            f'<p><a href="{CONNECTED_PATH}">How they connect</a></p>')


page(CONNECTED_PATH, f"doremi.chat and sheer.wtf | {BRAND}",
     "doremi.chat and sheer.wtf are connected: one account, meeting people from what you find, shared only with consent, and AI helpers.",
     "",
     hero(None, "doremi.chat and sheer.wtf<br><span>Connected.</span>",
          f"Two products by {BRAND}, one account. sheer.wtf is coming soon.", center=True)
     + section("how", "How", "What connects them.", card(connected_list(CONNECTED))))

# ---------- vagdedes: the one who makes it, in his own words ----------
# his voice: plain, short, honest. his github picture, pixels kept sharp
VAGDEDES = [
    ("name", "The name.", [
        "I was always a realist. My idealistic father taught me to move between two worlds: reality and pure ideas.",
        f"That's where the name {BRAND} comes from.",
    ]),
    ("hcpvp", "Where I started.", [
        "I taught myself to program, more than ten years ago.",
        Raw(f'My first product was a Minecraft server, HCPVP (HardcorePvP), on <a href="https://hcpvp.net"{NOOPENER}>hcpvp.net</a> '
            'and hcpvp.eu. It became one of the best-loved Greek KitPvP servers, thanks to its custom plugins.'),
        "I took ideas from MCPVP and old soup PvP, and later added pot PvP, MCSG, Build UHC and more. It created memories "
        "that the kid version of many of us will never forget.",
        Raw(f'hcpvp.net is still mine, and leads to my Discord server today. Its trailers: '
            f'<a href="https://www.youtube.com/watch?v=2BaHPPuKknM"{NOOPENER}>2015</a> and '
            f'<a href="https://www.youtube.com/watch?v=1chkPnoqryw"{NOOPENER}>2016</a>.'),
    ]),
    ("spartan", "Spartan AntiCheat.", [
        "My second was Spartan AntiCheat, an anti-cheat for Minecraft servers. For about 5 years, it was one of the "
        "best-selling anti-cheats: over 15,000 sold around the world, and I answered over 100,000 support messages myself.",
        "That's why support here is answered by humans.",
    ]),
    ("adhd", "ADHD.", [
        "I have ADHD. idealistic.click is water you click or tap to make ripples: it helped me deal with it.",
        "I build with it, not against it.",
    ]),
    ("buffett", "Trajectory over speed.", [
        "To Warren Buffett, the trajectory always mattered more than the speed. His website was always plain HTML.",
        Raw('So this website\'s CSS is plain, and works even in the oldest browsers. '
            '<a href="/idealistic.news/warren-buffett-in-our-design/">His story, in how this website is made</a>.'),
    ]),
    ("why", f"Why {BRAND}.", [
        "I want people to meet over what they love, and to keep what they write theirs.",
        "I don't let abusers in. If one gets through, they're out, and stay out.",
    ]),
    ("work", "How I work.", [
        "One person, with AI. Ideas come fast and I work in bursts, but every detail is checked before it goes out.",
        "I review the code. I don't put in anything I don't understand or couldn't write myself.",
        "The AI and I learn from each other, all the time. It's like a co-developer to me. Time with my friends, away "
        "from the screen, matters to me too.",
    ]),
    ("personality", "My personality.", [
        Raw("<b>MBTI</b>: INTJ.<br><b>Enneagram</b>: 5w6, the Investigator with a 6 wing.<br><b>Big Five</b>: high in openness and "
            "conscientiousness; reserved and direct, so lower in extraversion and agreeableness."),
        "From tests, my own read of myself, and how others see me.",
    ]),
    ("never", "What I won't do.", [
        "No ads. No selling your data. No fake people: an AI here is always marked as one. No abusers.",
    ]),
    ("now", "What I'm making now.", [
        Raw('<a href="/doremi.chat/">doremi.chat</a>: meet people who love what you love.'),
        Raw('<a href="/sheer.wtf/">sheer.wtf</a>: a universe made of doremi.chat\'s conversations.'),
        Raw(f'<a href="/radio/">Radio</a>: {RADIO_COUNT} stations of free music, playing live.'),
    ]),
]
# the page in three parts, after a short timeline: the story, how I work, what I stand for
VAGDEDES_GROUPS = [
    ("story", "The story", "Where it comes from.", ["name", "hcpvp", "spartan"]),
    ("how", "How I work", "With it, not against it.", ["adhd", "buffett", "work", "personality"]),
    ("stand", "What I stand for", "And what I'm making.", ["why", "never", "now"]),
]
VAGDEDES_TIMELINE = [
    ("More than ten years ago", "Taught myself to program."),
    ("2015", "HCPVP, my Minecraft server."),
    ("Then", "Spartan AntiCheat, for about 5 years."),
    ("2026", f"{BRAND}: doremi.chat first."),
]


def vagdedes_part(said):
    return "".join(f"<p>{s if isinstance(s, Raw) else e(s)}</p>" for s in said)


page("/vagdedes/", f"Vagdedes | {BRAND}",
     f"Vagdedes, who makes {BRAND}: a realist with an idealistic father, self-taught, the maker of Spartan AntiCheat.",
     "",
     hero(None, f"Vagdedes<br><span>I make {BRAND}.</span>", "A realist, raised by an idealist.", center=True,
          art='<img class="vagdedes" src="/assets/img/vagdedes.png" width="120" height="120" alt="Vagdedes">')
     + cards([f'<span class="label">{e(when)}</span><span class="title">{e(what)}</span>' for when, what in VAGDEDES_TIMELINE], 200)
     + "".join(section(sid, lab, title, cards([f'<span class="title">{e(t_)}</span><div class="prose">{vagdedes_part(said)}</div>'
                                               for k, t_, said in VAGDEDES if k in keys], 340))
               for sid, lab, title, keys in VAGDEDES_GROUPS)
     + '<div class="sp-16"></div>'
     + card(f'<span class="title">Where to find me</span><p>On <a href="https://idealistic.company/discord"{NOOPENER}>my Discord server</a>.</p>'
            f'<p class="muted small">And <a href="https://www.linkedin.com/in/vagdedes"{NOOPENER}>LinkedIn</a>, if you need it. '
            "I don't update it often: I'd rather talk for real.</p>"))

# ---------- sheer.wtf: coming soon, next to doremi.chat ----------
# a preview for the few with its password (site.js keeps it in a cookie for /sheer.wtf/universe/ alone; the server checks it there,
# a wrong one comes back here with ?preview=wrong)
PREVIEW_FORM = (f'<div class="sp-16"></div>' + card(
    '<form class="preview-form" id="preview" autocomplete="off"><span class="title">Have the password?</span>'
    '<p class="muted small">Play the preview.</p>'
    '<input class="field" id="preview-pass" type="password" autocomplete="current-password" maxlength="60" placeholder="Password" aria-label="Password">'
    f'<div class="sp-8"></div>{action("Play", "solid", "m", "arrow", " data-submit")}'
    '<p class="muted small" id="preview-said" role="status"></p></form>'))
# what it looks like, in pictures from the preview (no words on them, nobody's names or places): what you see and
# every kind of star, a line each
def shot(img, title, line, alt):
    return card(f'<img class="shot" src="/assets/img/sheer/{img}.jpg" width="960" height="540" alt="{e(alt)}" loading="lazy">'
                f'<span class="title">{title}</span><p class="muted">{line}</p>', "shot-card")


SHEER_SEE = [("galaxy", "Galaxies", "The topics, like /music. Topics close in meaning sit close together.", "A galaxy of stars and coloured gas"),
             ("main", "Stars", "What's inside a topic, like /music/jazz. Fly close to one to read what people say there.", "A star glowing in space"),
             ("planet", "Planets", "Deeper still, like /music/jazz/piano, with moons a level deeper. Fly down and land on one. Anyone can make one: dock at a star or a planet and name it.", "A blue planet with clouds, seen from space"),
             ("hole", "Black holes", "Spinning ones sit in the middle of every galaxy, jets streaming from them: fall in and you come out in another galaxy. Still ones are places that went quiet: come too close and you fall in, back away at full power to get out.", "A spinning black hole with a glowing disk and two jets"),
             ("wormhole", "Wormholes", "Shortcuts to other clusters of topics.", "A ring in space with stars seen through it"),
             ("comet", "Comets", "They cross the universe. Pass close and they pull you a little off course.", "A comet's long trail across the stars"),
             ("saturn", "Our solar system", "The Sun and its planets are here too, each with what we know about it.", "Saturn and its rings"),
             ("earth", "Earth", "Fly down to Earth and over the real places on it.", "Earth's curve and atmosphere from above")]
SHEER_STARS = [("main", "Star", "Like our Sun: steady, burning for billions of years.", "A white star"),
               ("giant", "Red giant", "An old star, swollen huge and cool. Here, a place close to full.", "A large orange-red star"),
               ("blue", "Blue supergiant", "Huge, hot and bright. It burns out fast.", "A bright blue star"),
               ("dwarf", "White dwarf", "What's left of a star like the Sun: small, hot, slowly cooling.", "A small white star"),
               ("pulsar", "Pulsar", "A spinning neutron star, its beams sweeping past like a lighthouse.", "A tiny star with two long beams"),
               ("magnetar", "Magnetar", "A neutron star with the strongest magnetism we know of.", "A tiny purple star with beams and rings"),
               ("binary", "Binary star", "Two stars going round each other.", "Two stars side by side"),
               ("variable", "Variable star", "A star whose brightness rises and falls.", "A yellow star"),
               ("proto", "Protostar", "A star still forming from gas and dust. Here, a new place, just started.", "A young star with a thin jet")]


# what happens there, a line each, no pictures: each from something real in doremi.chat
SHEER_HAPPENS = [("Nebulae", "Where several new places opened in the last day. They fade as the places settle."),
                 ("Supernovae", "A busy place that went deeper, or closed after a big run. You see the flash from far away."),
                 ("Rogue planets", "A planet whose star closed. It drifts between galaxies until someone docks with it, then stays there."),
                 ("The quasar", "The day's busiest galaxy beams from its middle. Tap the beam to fly there."),
                 ("Asteroid belts", "Messages nobody answered yet, around their star. Tap one to read it and answer."),
                 ("Probes", "Your messages flying out to where you wrote them, and replies flying back to you."),
                 ("Space stations", "Where your contacts are talking, with their dots."),
                 ("Eclipses", "Someone whose interests are close to yours is talking nearby. Never who.")]


# on the page: three of what you see, short. the rest folded under a link (opened by a shared #part, site.js)
SHEER_FIRST = {"galaxy": None, "main": None, "hole": "Spinning ones sit in the middle of every galaxy: fall in and you come out in another galaxy."}


def sheer_more():
    first = [shot(img, title, SHEER_FIRST[img] or line, alt) for img, title, line, alt in SHEER_SEE if img in SHEER_FIRST]
    rest = [shot(*x) for x in SHEER_SEE if x[0] not in SHEER_FIRST]
    fold = (f'<details class="sheer-more" id="more"><summary>More of the universe</summary>'
            + section("what-else", "In the universe", "What else you see", grid(rest, 300))
            + section("what-happens", "In the universe", "What happens there",
                      cards([f'<span class="title">{t}</span><p class="muted">{line}</p>' for t, line in SHEER_HAPPENS], 300),
                      "Belts, probes, space stations and eclipses show when you're signed in.")
            + section("kinds-of-stars", "Stars", "Every kind of star",
                      grid([shot(*x) for x in SHEER_STARS], 300),
                      "Each star is one of these, and each sounds different too. A new place starts as a protostar; one that's nearly full swells into a red giant.")
            + f'<div class="sp-16"></div>{card(connected_preview())}</details>')
    return (section("what-you-see", "In the universe", "What you see", grid(first, 300),
                    "A universe made of doremi.chat's conversations. Fly through it, land where people are talking, and join in.")
            + gap(16) + fold)


# sheer.wtf's own release list: one email when it's out, in the same words as doremi.chat's
SHEER_RELEASE = (f'<div class="sp-16"></div>' + card("<span class=\"title\">Tell me when sheer.wtf is out.</span>"
                 "<p class=\"muted small\">Want one email when it's out? We send your email a link to confirm, and every email "
                 f"from the list has a link to leave it.</p>{release_form('sheer', 'sheer')}"))


for key, name, _ in [item for item in NAV if item[1] in COMING_SOON]:
    page(f"/{name}/", f"{name} | {BRAND}", f"{name}, a new product by {COMPANY}. Coming soon.", key,
         hero(None, f"{name}<br><span>Coming soon.</span>",
              f"A new product by {BRAND}, on its way. You will find it here when it is ready.", center=True, art=tile(key, key, 88))
         + (f'{sheer_more()}{SHEER_RELEASE}{PREVIEW_FORM}' if name == "sheer.wtf" else ""))

# ---------- the shop: a name on one of our domains ----------
# a name is three things at once: name.domain, domain/name and, if wanted, name@domain. it leads to a link its renter
# picks (NAME_LEADS), the backend sends it there. each domain has its page, /shop/<domain>/, and any other address
# under it (/shop/needs.mom/alice/) is that page too (.htaccess), with the name from the address filled in and looked
# up (rent.js): free, taken and where it leads, or not for anyone
EXAMPLE_NAME = "yourname"
NAME_HELP = "/idealistic.help/#" + slug_of(NAME_QUESTION)
NAME_LINE = "It leads to your profile or your group, and you change where whenever you like."


def named(text):
    return text.replace("{name}", f'<span data-name>{EXAMPLE_NAME}</span>')


def rent_page(domain):
    others = [d for d in RENTALS if d != domain]
    form = f"""<form id="rent" data-domain="{e(domain)}" data-price="{RENT_PRICE}" data-api="{API}" data-reserved="{e(" ".join(RESERVED))}" data-reserved-parts="{e(" ".join(RESERVED_PARTS))}" onsubmit="return false">
{label('<label for="rent-name">Your name</label>')}
<input class="field name-field" id="rent-name" maxlength="63" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" placeholder="{EXAMPLE_NAME}" aria-describedby="rent-rule">
<p class="muted small" id="rent-rule" role="status">Letters, digits and hyphens, up to 63, not starting or ending with a hyphen.</p>
<p class="big" id="rent-there" hidden></p>
<div id="rent-free">
<ul class="ticks forms">
<li><span class="tick bg-shop">{icon("check")}</span><code>{named("{name}")}.{e(domain)}</code><br><span class="muted small">Your subdomain: it takes people to a link you pick, your profile or your group</span></li>
<li><span class="tick bg-shop">{icon("check")}</span><code>{e(domain)}/{named("{name}")}</code><br><span class="muted small">Your short address: the same link</span></li>
<li><span class="tick bg-shop">{icon("check")}</span><code>{named("{name}")}@{e(domain)}</code><br><span class="muted small">Forwarded to your own email, for receiving only, if you want it</span></li>
</ul>
<span class="btn l soft" aria-disabled="true">Renting soon</span>
</div>
</form>"""
    price = f"""{label("Price")}
<span class="price">&euro;{RENT_PRICE}</span> <span class="muted">a month + VAT</span>
<p class="muted">For one name, all three ways. The same for everyone.</p>
{label("How many")}
<p class="big"><b>Up to {RENT_CAP:,} names</b> on {e(domain)}, first come.</p>
{label("Then")}
<p class="muted">Renting opens soon. Once a name is yours, you pick where it leads, on <a href="/account/">your account page</a> or with <code>Iname</code> in doremi.chat, and change it whenever you like: we check it each time.</p>
{label("Rules")}
<p class="muted">Names of brands, official bodies and ours aren't for rent, nor ones made to look like a sign-in, nor well-known people's full names. A name may not point at, mock or pass for a real person: one that does, or misleads or harms anyone, is taken down, without a refund. Who rents a name is known to us only, never shown.</p>
<p class="muted">See a name on {e(domain)} misused? <a href="/idealistic.help/?subject={quote("Report a name on " + domain)}">Report it</a>: we look at every report within 24 hours.</p>"""
    more = cards([f"""<span class="title"><a href="/shop/{e(d)}/">{e(d)}</a></span>
<p class="muted small">{EXAMPLE_NAME}.{e(d)}</p>
{pill(f"See {d}", f"/shop/{d}/", "page", "s", "arrow")}""" for d in others], 420)
    page(f"/shop/{domain}/", f"Rent a name on {domain} | {BRAND}",
         f"Your name on {domain}: {EXAMPLE_NAME}.{domain}, {domain}/{EXAMPLE_NAME} and {EXAMPLE_NAME}@{domain}, leading to "
         f"your profile or your group, for €{RENT_PRICE} a month + VAT.", "shop",
         hero("Shop", f'<span id="rent-top">{wrappable(domain)}</span><br><span>A name of your own.</span>',
              f"Pick a name: it's yours on {e(domain)} three ways. {NAME_LINE}",
              share(domain, f"{domain}: a name of your own, leading to your profile or your group.", f"/shop/{domain}/", False))
         + gap(8) + grid([card(form), card(price)], 420)
         + section("leads", "Where it can lead", "Your profile, your group, or one of our places.", shop_leads())
         + section("more", "Also for rent", "Our other domains.", more), scripts=("rent",))


for _domain in RENTALS:
    rent_page(_domain)

page("/idealistic.shop/", f"Shop | {BRAND}", f"Rent a name on one of our domains: {', '.join(RENTALS)}. {NAME_LINE}", "shop",
     hero(None, "Shop<br><span>A name of your own.</span>",
          'Rent a name on one of our domains: it leads to your profile or your group. Everything else we sell is in <a href="/idealistic.help/#sales">Sales</a>.')
     + section("domains", "Domains", "Pick a domain.", cards([f"""{share(d, f"{d}: a name of your own, leading to your profile or your group.", f"/shop/{d}/")}{badge("For rent")}
<span class="plan-name"><a href="/shop/{e(d)}/">{e(d)}</a></span>
<p class="muted">{EXAMPLE_NAME}.{e(d)}</p>
{pill("Rent a name", f"/shop/{d}/", icon_name="arrow", label=f"Rent a name on {d}")}""" for d in RENTALS], g="g4w"))
     + section("how", "How it works", "Three ways, one link.", cards([
         f'<span class="title">{EXAMPLE_NAME}.{e(RENTALS[0])}, {e(RENTALS[0])}/{EXAMPLE_NAME} and {EXAMPLE_NAME}@{e(RENTALS[0])}.</span>',
         f'<span class="title">Your profile or your group, changed whenever you like.</span>',
         f'<span class="title">&euro;{RENT_PRICE} a month + VAT, the same for everyone.</span>'], 340))
     + section("leads", "Where it can lead", "Your profile, your group, or one of our places.", shop_leads()))

# ---------- Click: water to make ripples in, for the fun of it ----------
# it helped our creator with his adhd. a click or a tap drops a stone in, moving across it ripples behind you, carried
# the way you go, the way water does (click.js)
# plain old css: keyframes, transforms and a gradient, nothing newer than internet explorer 11 understands
page("/idealistic.click/", f"Click | {BRAND}",
     "idealistic.click: water you click or tap to make ripples. It helped our creator deal with his ADHD.",
     "click",
     hero(None, "Click<br><span>Make ripples.</span>",
          "This water helped our creator deal with his ADHD. Click or tap anywhere in it, as much as you like, and "
          "watch the ripples spread and fade. Move across it and they follow you.")
     + f"""<div class="click-back" id="click-back" hidden>{pill("Back", "/", "soft", "s", "back", ' id="click-back-go"')} <span class="muted small" id="click-from"></span></div>
<div class="pond" id="pond" tabindex="0" role="button" aria-label="Water: click, tap or press Enter to make ripples">
<span class="shine" aria-hidden="true"></span>
<div class="pond-words" id="pond-words" aria-live="polite" hidden><div class="pond-crawl" id="pond-inner"></div></div>
</div>""",
     scripts=("click",))


# ---------- Radio: stations of free music, playing live ----------
# each station's songs in an order of its own, shuffled again every time round, the same for everyone: whoever tunes
# in hears what everyone on it hears, from where they are in it (radio.js). between songs, the station's few notes.
# the songs and their credits are in assets/radio.json: only cc0, cc by or public domain, each checked against its
# licence where it's kept (archive.org), and played from our own copy (api.doremi.chat/radio/, r2)
# what plays, said once: each station's first genre, in the dial's order ("Classical, funk, jazz ... and techno"); names from places keep their capital

# what plays, said once: each station's first genre, in the dial's order ("Funk, hip hop, rock ... and lo-fi")
def _genre_word(g, first):
    return g if first or g.isupper() or g[:2].isupper() or g in ("Latin", "Celtic") else g[:1].lower() + g[1:]


_firsts = [_genre_word(s["genres"][0], i == 0) for i, s in enumerate(RADIO["stations"]) if s.get("genres")]
RADIO_GENRES = ", ".join(_firsts[:-1]) + " and " + _firsts[-1] if len(_firsts) > 1 else "".join(_firsts)


def dial_at(freq):
    """where a frequency sits on the dial, in % of its width (a little room at each end)"""
    return round(4 + (float(freq) - RADIO_LOW) / (RADIO_HIGH - RADIO_LOW) * 92, 2)


def radio_dial():
    ticks = "".join(f'<span class="dial-tick{" big" if f % 4 == 0 else ""}" style="left: {dial_at(f)}%"></span>' for f in range(88, 109))
    nums = "".join(f'<span class="dial-num" style="left: {dial_at(f)}%">{f}</span>' for f in range(88, 109, 4))
    marks = "".join(f'<button type="button" class="dial-mark" data-station="{s["id"]}" tabindex="-1" style="left: {dial_at(s["freq"])}%; background: {s["colour"]}" '
                    f'aria-hidden="true" title="{e(s["name"])} {s["freq"]}"></button>' for s in RADIO["stations"])
    first = RADIO["stations"][0]
    return (f'<div class="dial">{ticks}{nums}{marks}<span class="dial-needle" id="radio-needle" style="left: {dial_at(first["freq"])}%"></span></div>')


def station_button(s):
    return (f'<button type="button" class="card station" data-station="{s["id"]}" aria-pressed="false">'
            f'<span class="station-freq" style="background: {s["colour"]}">{s["freq"]}</span>'
            f'<span class="station-words"><span class="title">{e(s["name"])}</span><span class="muted small">{e(s["line"])}</span>'
            # the genres everyone knows by name, so it's clear what plays before tuning in
            f'<span class="small station-genres">{e(" · ".join(s.get("genres", [])))}</span>'
            f'<span class="small station-now" data-now>{EQ}<span data-now-words></span></span></span>'
            f'<span class="station-ring" style="border-color: {s["colour"]}"></span></button>')


# a station with its share beside it (a button can't hold another): the song playing on it goes in the words (site.js)
def station_cell(s):
    return (f'<div class="station-cell" id="{s["id"]}">{station_button(s)}'
            + share(f'{s["name"]} {s["freq"]}', f'{s["name"]} {s["freq"]}, on Radio: {s["line"]}', f'/radio/#{s["id"]}',
                    attrs=f' data-share-station="{s["id"]}"') + '</div>')


def credits_list(s):
    rows = "".join(f'<li data-track="{e(t["id"])}" data-of="{s["id"]}"><cite>{e(t["title"])}</cite> by {e(t["artist"])}, from {e(t["album"])}. '
                   f'<a href="{e(t["license_url"])}"{NOOPENER}>{e(t["license"])}</a>, <a href="{e(t["source"])}"{NOOPENER}>source</a>.</li>'
                   for t in s["tracks"])
    return (f'<details class="credits"><summary><span class="station-dot" style="background: {s["colour"]}"></span>{e(s["name"])} {s["freq"]}'
            f' <span class="muted small">{len(s["tracks"])} songs</span></summary><ol class="small">{rows}</ol></details>')


tuner = f"""<div class="tuner" id="radio" data-src="{RADIO_SRC}">
{radio_dial()}
{presets()}
<div class="tuner-now">
<div class="tuner-words" aria-live="polite">
<span class="tuner-station"><span id="radio-name">Pick a station</span> <span id="radio-freq"></span><span class="tuner-live" id="radio-live" hidden>Live</span> {share("what's playing", f"Radio: {RADIO_COUNT} stations of free music, playing live.", "/radio/", False, ' data-share-station=""')}</span>
<span class="tuner-title" id="radio-title">{RADIO_COUNT_UP} stations, always on.</span>
<span class="tuner-credit" id="radio-credit">Pick a station to tune in.</span>
<div class="tuner-bar" aria-hidden="true"><span id="radio-progress"></span></div>
<span class="tuner-time" id="radio-time"></span>
<span class="tuner-own" id="radio-own" hidden>{action("Skip song", "soft", "s", None, ' id="radio-skip"')} {action("Back to live", "page", "s", None, ' id="radio-back" hidden')}</span>
</div>
<div class="tuner-keys">{round_button("prev", "Previous station", ' id="radio-prev"')}{round_button("play", "Play", ' id="radio-play"', "solid")}{round_button("next", "Next station", ' id="radio-next"')}</div>
</div>
<label class="radio-level-row small">Volume <input type="range" class="radio-level" min="0" max="100" step="1" value="100" aria-label="Radio volume"></label>
</div>"""
page("/radio/", f"Radio | {BRAND}",
     f"Radio: {RADIO_COUNT} stations of free music, playing live. {RADIO_GENRES}. No ads, no hosts.",
     "radio",
     hero(None, "Radio<br><span>Always on.</span>",
          f"{RADIO_COUNT_UP} stations of free music, playing live: everyone on a station hears the same song at the same moment. "
          "Free, no ads, no hosts, a few notes between songs.")
     + tuner
     + grid([station_cell(s) for s in RADIO["stations"]], 340)
     + section("credits", "Credits", "Every song, and whose it is.",
               '<p class="muted small" id="radio-perk">With a <a href="/idealistic.club/">Club</a> plan or a name on our domains, '
               "skip songs, and tap any song here to play it.</p>"
               + "".join(credits_list(s) for s in RADIO["stations"]),
               "Every song here is free to share: CC0, CC BY or public domain. Each is credited with where it comes from, and plays from our own storage.")
     + section("creators", "From creators", "Coming soon.",
               card("<p>Streams and podcasts whose makers let them play here, next to the stations.</p>")),
     scripts=("radio",))


# ---------- Discounts: a code for whoever it fits, on every plan ----------
# we don't check anyone: it would take far too long, and we trust most, if not all, to tell the truth. each code is
# a Stripe promotion code (made there), entered at checkout. a reason with no code yet says so
DISCOUNTS = [
    # who, what it's for, its code (capitals, as entered at checkout), % off every month, free months first
    ("Student", "School or university", "STUDENT30", 30, 0),
    ("Teacher or school", "Teaching and classrooms", "TEACHER30", 30, 0),
    ("Non-profit organisation", "Charities and causes", "NONPROFIT30", 30, 0),
    ("Open-source project", "Free software you maintain", "OPENSOURCE30", 30, 0),
    ("Content creator", "Videos, streams and writing", "CREATOR30", 30, 1),
    ("Financial hardship", "When the price is too much", "HARDSHIP35", 35, 0),
]


# what a plan costs with a code: a month (stripe takes the discount off in cents, rounded), and its first year
def with_code(pct, free):
    cents = round(float(PLAN_PRICE) * 100)
    month = cents - round(cents * pct / 100)
    return month, month * (12 - free)


def euros(cents):
    return money(f"{cents / 100:.2f}")


FULL_YEAR = round(float(PLAN_PRICE) * 100) * 12
discount_cards = cards([f"""<span class="title">{e(who)}</span>
<p class="muted small">{e(what)}</p>
<p><span class="label">Your code</span> <code class="promo">{e(code)}</code></p>
<p><span class="price">{euros(with_code(pct, free)[0])}</span> <span class="muted">a month + <span class="tax">VAT</span>, not {money(PLAN_PRICE)}</span></p>
<ul class="ticks">
<li><span class="tick pro" title="Good at">{icon("check")}</span>{pct}% off, every month</li>
{f'<li><span class="tick pro" title="Good at">{icon("check")}</span>Your first month free</li>' if free else ""}
<li><span class="tick pro" title="Good at">{icon("check")}</span>{euros(FULL_YEAR - with_code(pct, free)[1])} saved in a year</li>
<li><span class="tick pro" title="Good at">{icon("check")}</span>On every plan, no proof asked</li>
</ul>"""
                        for who, what, code, pct, free in DISCOUNTS], 300)


# side by side, the way the club compares its plans: a month and a year with each code, and without one
def discount_glance():
    out = []
    for what, values in [
        ("A month", [("No code", round(float(PLAN_PRICE) * 100))] + [(code, with_code(pct, free)[0]) for _, _, code, pct, free in DISCOUNTS]),
        ("Saved in your first year", [("No code", 0)] + [(code, FULL_YEAR - with_code(pct, free)[1]) for _, _, code, pct, free in DISCOUNTS]),
    ]:
        most = max(v for _, v in values) or 1
        saved = what.startswith("Saved")
        rows = "\n".join(
            (f'<tr><td class="name muted">{e(name)}</td>' if name == "No code" else f'<tr><td class="name"><code class="promo">{e(name)}</code></td>') + '<td><div class="bar">'
            + (f'<span class="bg-{"doremi" if name != "No code" else "free"}" style="width: {max(3, 100 * v / most):.1f}%"></span>' if v else "")
            + f'</div></td><td class="value">{euros(v) if v else "&mdash;"}</td></tr>'
            for name, v in values)
        out.append(f"""<span class="title">{e(what)}</span>
<table class="bars">
{rows}
</table>""")
    return cards(out, 300)


# discounts: sections of club (idealistic.discount is gone), after its plans side by side
def discount_sections():
    return (section("discounts", "Discounts", "Who they're for.", discount_cards,
                    "If one of these is you, take its code and enter it at checkout, on any plan. We don't ask for proof: "
                    "checking would take far too long, and we trust you to tell the truth.",
                    share("the discounts", "Discounts on every doremi.chat plan, for students, teachers, creators and more. No proof asked.",
                          "/idealistic.club/#discounts", False))
            + section("discount-glance", "At a glance", "What each code saves, side by side.", discount_glance()
                      + '<p class="muted small">Content creators get their first month free, then 30% off.</p>')
            + section("other", "Something else", "Not on the list?",
                      card(f'<p class="big">Tell us why, and we\'ll see what we can do.</p>'
                           f'{pill("Write to us", "/idealistic.help/?subject=" + quote("A discount"), "soft", icon_name="email")}')))


# idealistic.chat's free messages a day, and the price past them (its page and Sales)
KEEPER_FREE = "5,000"
KEEPER_MILLION = "10"

# ---------- Sales: everything we sell, with its price, each leading to its own page. a section of help (idealistic.sale
# is gone) ----------
sales_plans = "\n".join(
    f'<a class="link-row" href="/idealistic.{slug}/">{tile("club", slug, 40)}<span class="words"><span class="title ink-{slug}">'
    f'{PLAN_NAME[slug]}</span><span class="muted small">{e(CHARACTER[slug][0])} · {money(PLAN_PRICE)} a month + '
    f'<span class="tax">VAT</span></span></span></a>' for slug in PLANS)
sales_names = "\n".join(
    f'<a class="link-row" href="/shop/{e(d)}/">{tile("shop", "shop", 40)}<span class="words"><span class="title">{e(d)}'
    f'</span><span class="muted small">{EXAMPLE_NAME}.{e(d)}</span></span></a>' for d in RENTALS)
sales_body = (pill("Talk to sales", "/idealistic.help/?subject=" + quote("Sales"), icon_name="email")
              + gap(16) + grid([card(f"""{label("Club")}
<span class="title">Plans for doremi.chat.</span>
<p class="muted small">Seven characters, one price. Discounts work on every plan: <a href="/idealistic.club/#discounts">Discounts</a>.</p>
{sales_plans}"""), card(f"""{label("Shop")}
<span class="title">A name on our domains.</span>
<p class="muted">&euro;{RENT_PRICE} a month + VAT for each name, leading to your profile or your group.</p>
{sales_names}"""), card(f"""{label("idealistic.chat")}
<span class="title">Keeps your groups on their topic.</span>
<p class="muted">Free for {KEEPER_FREE} messages a day. Past that: 1 million a month with a Club plan, then ${KEEPER_MILLION} per million.</p>
<a class="link-row" href="/idealistic.chat/#packs">{tile("keeper", "keeper", 40)}<span class="words"><span class="title">More messages</span><span class="muted small">${KEEPER_MILLION} per million · soon</span></span></a>""")], 420))

# ---------- FAQ: one question open at a time (site.js closes the others) ----------
FAQ_IDS = [slug_of(q) for q, _ in FAQ]
assert len(set(FAQ_IDS)) == len(FAQ_IDS), "two questions with the same #id"
faq_items = cards([f"""<details data-group="faq" id="{qid}">
<summary>{e(q)}</summary>
{share("this answer", q, f"/idealistic.help/#{qid}")}{a if a.startswith("<p>") else f"<p>{a}</p>"}
</details>""" for (q, a), qid in zip(FAQ, FAQ_IDS)], 380)
# ---------- Work: sections of the company page (idealistic.work is gone) ----------
work_sections = (
     section("work", "Work with us", "Engineers and email support.", cards([f"""{tile(name, grad, 52)}
<div class="sp-12"></div>
<span class="title">{e(title)}</span>
<p class="muted">{e(text)}</p>
{pill(act, APPLY_LINK + "&body=" + quote(start), "solid", "s")}""" for (title, text, act, start), (name, grad) in zip(roles, [("work", "work"), ("email", "email")])], 420),
             "We are a small team of humans, and we mostly look for engineers and people for email support. If that sounds like you, write to us.")
     + section("apply", "How to apply", "Write to us.", card(f"""<p class="big">Tell us which role you are interested in, a little about yourself, and share links to your CV and to what you have built or done, such as GitHub or a portfolio. There is no application form and no account to create.</p>
{pill("Apply by email", APPLY_LINK, icon_name="email")}""")))


# ---------- AI ----------
def ai_section(slug, product, title, tools, notes):
    items = [f"""<span class="typer ink-seat">{e(cmd)}</span>
<span class="title">{e(what)}</span>
<p class="muted">{e(text)}</p>
{pill(PLAN_NAME.get(plan, "Club"), href, "solid", "s", grad=f"g-{plan}") if plan else pill("Try it in the chat", href, "solid", "s", "doremi")}""" for cmd, what, text, (plan, href) in tools]
    # two a row: an odd last one takes the whole row, no empty space beside it
    tool_cards = (cards(items[:-1], 420) + gap(20) + card(items[-1])) if len(items) % 2 and len(items) > 1 else cards(items, 420)
    lines = "\n".join(f'<li>{tile("check", "ai", 28)}{e(n)}</li>' for n in notes)
    return section(slug, product, e(title), tool_cards + gap(20) + card(f"""<span class="title">What it reads, and where it runs.</span>
<ul class="ticks tiles">
{lines}
</ul>
<a href="/legal/privacy_policy/#ai">More about your messages</a>"""))


# what's the ai and what isn't: the ai writes; an embedding is numbers a model makes; the rest is statistics on them
AI_APART = [
    ("The AI", "It writes.",
     "Ibot's answers are written by language models: Gemma 4, Google's open-source "
     "model, with Meta's Llama 4 Scout when it's busy, both run by Cloudflare. Writing costs, so they're counted, a few a day."),
    ("Embeddings", "Numbers, not words.",
     f"An embedding is a list of numbers that describes what a message is about, made by {EMBEDDER}. It's made with AI, "
     "but it isn't the AI talking: it writes nothing and decides nothing on its own. So it knows slang and names "
     "too, a language model first spells each message out in one plain line, used only for the numbers and never kept."),
    ("Statistics", "Comparing the numbers.",
     "Matching people, finding channels, keeping a group on its topic and spotting what's never allowed all compare "
     "those numbers: how close two are, what's usual somewhere, and how far a message falls from it. That's statistics "
     "and machine learning, cheap enough to do for every message, which is why it's free."),
]


def ai_apart():
    items = [f'{label(lab)}\n<span class="title">{e(title)}</span>\n<p class="muted">{e(text)}</p>' for lab, title, text in AI_APART]
    return section("ai-and-statistics", "AI and statistics", "Not everything is the AI.", cards(items, 340),
                   "We use AI, and statistics and machine learning too. They're not the same thing, so here's which does what.")


page("/idealistic.ai/", f"AI | {BRAND}", "The AI in our products: Ibot, the helper in doremi.chat, what it answers and what it reads.", "ai",
     hero(None, "AI<br><span>In our products.</span>",
          "What our AI does, what it reads and who answers, product by product. doremi.chat first, more as we release them.")
     + ai_apart() + "".join(ai_section(*p) for p in AI_PRODUCTS))


# ---------- idealistic.chat: doremi.chat in groups, the topic keeper ----------
KEEPER_STEPS = [
    ("/topic", "Set the topic.", "An admin writes /topic and a few words, like /topic jazz guitar."),
    ("/topic nudge", "It's kept.",
     "Off the topic? A short nudge, the message moved out, or a private report to you. You choose."),
    ("/topic list", "Be found.", "People on doremi.chat whose interests are close to your topic can find your group."),
]


# every command, as telegram writes it and as discord does (its /topic has a part for each), what it does, and what
# to know. the same as the bot's own answers (the backend's text.ts)
KEEPER_COMMANDS = [
    ("/topic", "/topic show", "See how it's set.",
     "The topic, how strict, what happens to messages off it, whether reports are on, today's messages and the free "
     "ones left, and whether it's still learning. With no topic yet, the room's own name is taken as its topic, when "
     "it has one (a forum topic's name, a Discord channel's topic)."),
    ("/topic jazz guitar", "/topic set words:", "Set the topic.",
     "A few words, up to 300 characters: what the room is about, like /topic jazz guitar: gear, practice, gigs. It then learns how the room usually talks over its "
     "next 50 messages, and nudges nothing until then. Setting a new topic starts the learning again."),
    ("/topic 80%", "/topic strict percent:", "How strict, 0 to 100%.",
     "70% to start. Higher leaves only messages close to the topic alone; 40% and lower acts only on ones far from "
     "it. 0% acts on nothing for the topic: only what's never allowed goes."),
    ("/topic nudge", "/topic mode mode:nudge", "Off the topic: a nudge.",
     "To start with. A short reply to the message, gone after 30 seconds, saying where it would fit better."),
    ("/topic move", "/topic mode mode:move", "Off the topic: moved out.",
     "The message is taken out of the room, and its writer is told privately what it said and where it fits, often a "
     "doremi.chat group about exactly that. On Telegram, make idealistic.chat an admin that can delete messages."),
    ("/topic off", "/topic mode mode:off", "Off the topic: left alone.",
     "Messages stay as they are. What's never allowed is still taken out. With reports on, you decide yourself."),
    ("/topic report on", "/topic report state:on", "Reports to you.",
     "Whoever turns them on hears privately about each message off the topic: who wrote it, how many times so far, and "
     "what it said. On Telegram, press Start with the bot in private first; on Discord, allow direct messages from the "
     "server's members."),
    ("/topic report off", "/topic report state:off", "No more reports.", "The private reports stop."),
    ("/topic reset", "/topic reset", "Learn again.",
     "Back to the topic as it was set: what it learned about how the room talks is forgotten, and it learns again over "
     "the next 50 messages."),
    ("/topic list t.me/…", "/topic list link:", "Be found on doremi.chat.",
     "With an invite link (t.me/… or discord.gg/…), people on doremi.chat whose interests are close to your topic can "
     "find the room and join."),
    ("/topic unlist", "/topic unlist", "Not found any more.", "doremi.chat stops pointing anyone to the room."),
]
# what holds for every command
KEEPER_RULES = [
    "Only admins can use them; anyone else is told so.",
    "Each room keeps its own: a Telegram group, each of its forum topics, a Discord channel or a thread.",
    "Short messages (under 4 words) and replies to someone are never counted: that's how people talk.",
    "What's never allowed is taken out wherever idealistic.chat is, topic or not.",
    "It keeps none of your messages: only the topic, how close recent messages were (numbers), and how often each "
    "person was off it.",
]
KEEPER_ABOUT = ("idealistic.chat, the topic keeper for owners and admins of Telegram groups and Discord servers: set a "
                "topic, and it keeps them on it. Free.")
# for search engines: what it is, where it runs and what it costs, in the page's own words
KEEPER_APP = {"@type": "WebApplication", "@id": SITE + "/idealistic.chat/#app", "name": "idealistic.chat",
              "url": SITE + "/idealistic.chat/", "description": KEEPER_ABOUT, "applicationCategory": "CommunicationApplication",
              "operatingSystem": "Telegram, Discord", "installUrl": [TG_ADD, DC_ADD], "isAccessibleForFree": True,
              "image": SITE + "/assets/img/icon-600.png", "publisher": PUBLISHER,
              "offers": [{"@type": "Offer", "name": "Free", "price": "0", "priceCurrency": "EUR",
                          "description": f"Free for {KEEPER_FREE} messages a day."},
                         {"@type": "Offer", "name": f"Past {KEEPER_FREE} a day", "price": KEEPER_MILLION, "priceCurrency": "USD",
                          "description": f"Past {KEEPER_FREE} a day: 1 million a month with a Club plan, then ${KEEPER_MILLION} per million.",
                          "priceSpecification": {"@type": "UnitPriceSpecification", "price": KEEPER_MILLION, "priceCurrency": "USD",
                                                 "unitText": "1 million messages"}}]}


def keeper_page():
    steps = [f'<span class="typer ink-seat">{e(cmd)}</span>\n<span class="title">{e(title)}</span>\n<p class="muted">{e(text)}</p>'
             for cmd, title, text in KEEPER_STEPS]
    add = pill("Add to Telegram", TG_ADD, "solid") + " " + pill("Add to Discord", DC_ADD, "soft")
    more = (f'<p class="muted small" id="packs">It keeps none of your messages. Past {KEEPER_FREE} a day: 1 million a month with a '
            f'<a href="/idealistic.club/">Club</a> plan, then ${KEEPER_MILLION} per million (soon). <a href="/legal/privacy_policy/#groups">Privacy Policy</a> · <a href="/idealistic.ai/#ai-and-statistics">'
            'AI and statistics</a></p>')
    page("/idealistic.chat/", f"idealistic.chat | {BRAND}", KEEPER_ABOUT,
         "keeper",
         hero(None, "idealistic.chat<br><span>Keeps your groups on their topic.</span>",
              f"For owners and admins of Telegram groups and Discord servers. Free for {KEEPER_FREE} messages a day.", add, art=tile("keeper", "keeper", 88))
         + '<p class="muted small">Not to be confused with <a href="/">doremi.chat</a>, for everyone: where you meet people who love what you love.</p>\n'
         + section("how", "How it works", "Set a topic, and it's kept.", cards(steps, 340) + '<div class="sp-16"></div>' + more,
                   share_=share("idealistic.chat", "idealistic.chat keeps your groups on their topic: Telegram groups and Discord servers.",
                                "/idealistic.chat/#how", False))
         + section("commands", "Commands", "Every command, on Telegram and Discord.",
                   cards([f'<span class="typer ink-seat">{e(tg)}</span>\n<span class="title">{e(title)}</span>\n'
                          f'<p class="muted">{e(text)}</p>\n<p class="muted small">On Discord: <code>{e(dc)}</code></p>'
                          for tg, dc, title, text in KEEPER_COMMANDS], 340)
                   + '<div class="sp-16"></div>' + card('<span class="title">For every command</span><ul>'
                                                       + "".join(f"<li>{e(r)}</li>" for r in KEEPER_RULES) + "</ul>")),
         extra=ld(KEEPER_APP))


keeper_page()


# ---------- legal: five pages under one set of tabs (terms, privacy, data deletion, the company, the trademark) ----
def legal_tabs(key):
    # the hub (/legal/) is where they start: no tab of its own
    return " ".join(pill(text, href, "solid" if k == key else "soft", "s", LEGAL_ICONS[k][0], CURRENT if k == key else "")
                    for k, text, href in LEGAL_NAV)


def legal_page(key, path, h1, lead, body, description, extra=""):
    # the records go by their names (Company, Trademark), the rest by their heading's first line
    plain_h1 = {"company": "Company", "trademark": "Trademark"}.get(key) or re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", h1.split("<br>")[0])).strip()
    write(path, head(f"{plain_h1} | {BRAND}", description, path, look="has-up", extra=extra) + nav("legal", path) + f"""<main id="main">
{hero(None if key == "legal" else "Legal", h1, lead)}
<div class="tabs">{legal_tabs(key)}</div>
{body}
</main>
""" + footer(path=path))
    SITEMAP.append(path)
    PAGES[path] = (f"{plain_h1} | {BRAND}", description)


# the company and the trademark: their official records, the trademark's under the company's (idealistic.trade is gone)
def record_card(key, lab, heading, facts, action_text, href, note=""):
    rows = "\n".join(f'<tr><td class="muted">{e(name)}</td><td class="big"><b>{value}</b></td></tr>' for name, value in facts)
    return card(f"""{tile(LEGAL_ICONS[key][0], LEGAL_ICONS[key][1], 52)}
<div class="sp-16"></div>
{label(lab)}
<span class="title">{heading}</span>
<table class="facts">
{rows}
</table>
{f'<p class="muted">{note}</p>' if note else ""}
{pill(action_text, href, icon_name="arrow")}""")


def record_page(path, title, h1, lead, lab, heading, facts, action_text, href, description, more="", note="", key="trademark", extra="", before=""):
    inner = record_card(key, lab, heading, facts, action_text, href, note)
    legal_page(key, path, h1, lead, f'{before}<div class="sp-16"></div><div class="prose">{inner}</div>{more}', description, extra)


# terms, privacy and data deletion: need no javascript
def legal(key: str, path: str, title: str, meta: list, intro: list, sections: list, description: str) -> None:
    meta_html = " ".join(badge(f"{k}: {re.sub('<[^>]+>', '', v)}") for k, v in meta)
    intro_html = "\n".join(f'<p class="big">{p}</p>' for p in intro)
    contents = columns([f'<a href="#{sid}">{i + 1}. {e(heading)}</a>' for i, (sid, heading, _) in enumerate(sections)], 240)
    # like a newspaper: each section as long as it is, none stretched to its neighbour's height
    body = columns([card(f"""<h2 class="title" id="{sid}">{e(heading)}</h2>
{NL.join(p if p.startswith(("<ul", "<h3")) else f"<p>{p}</p>" for p in paragraphs)}""") for sid, heading, paragraphs in sections], 460)
    legal_page(key, path, e(title), meta_html, f"""<div class="prose wide">{intro_html}</div>
{gap(16)}
{card(f'<details open><summary>Contents</summary>{contents}</details>')}
{gap(20)}
{body}""", description)



# /legal/: where the legal pages start, each of them a card (the pages keep their own addresses)
LEGAL_ABOUT = {
    "terms_of_use": "The rules for using our websites, doremi.chat and the idealistic.club plans, in plain language.",
    "privacy_policy": "What personal data we collect, why, how long we keep it, and what you can do about it.",
    "user_data_deletion": "How to delete your account and everything linked to it.",
    "company": f"{COMPANY}, registered in Estonia: the official record.",
    "trademark": f"{BRAND}, an EU trademark: the official record.",
}


def legal_hub():
    items = [f"""{tile(LEGAL_ICONS[k][0], LEGAL_ICONS[k][1], 48)}
<div class="sp-12"></div>
<span class="title"><a href="{href}">{e(text)}</a></span>
<p class="muted">{e(LEGAL_ABOUT[k])}</p>
{pill("Read", href, "page", "s", "arrow", label=f"Read the {text}")}""" for k, text, href in LEGAL_NAV]
    legal_page("legal", "/legal/", "Legal<br><span>In one place.</span>",
               f"The terms, our privacy policy, deleting your data, and the official records of {COMPANY} and its trademark.",
               gap(16) + cards(items, 340), f"The legal information of {COMPANY}: terms, privacy, data deletion, company and trademark.")


legal_hub()

# ---------- legal texts ----------
support_link = f'<a href="/idealistic.help/#contact">{SEND_EMAIL}</a> (we always reply from <tt>{REPLY_EMAIL}</tt>)'
support_contact = f'Email: <a href="/idealistic.help/#contact">{SEND_EMAIL}</a><br>We always reply from <tt>{REPLY_EMAIL}</tt>'
contact_section = ("contact-us", "Contact us", [
    "If you have questions, you can contact us at:",
    f"{e(COMPANY)}<br>{support_contact}<br>{e(ADDRESS)}",
])

def ul(*items):
    return "<ul>" + "".join(f"<li>{i}</li>" for i in items) + "</ul>"


EFFECTIVE = "3rd of December 2026"
tickets = f'<a href="/idealistic.help/#contact">{SEND_EMAIL}</a>'
privacy_link = '<a href="/legal/privacy_policy/">Privacy Policy</a>'

# Terms of Use (also the Terms of Service), plain language; written from the doremi.chat spec (commands, plans,
# seats do-si, AI scope, minimum age 16, Stripe Managed Payments as merchant of record, no 14-day withdrawal)
legal("terms_of_use", "/legal/terms_of_use/", "Terms of Use",
      [("Effective Date", EFFECTIVE), ("Company", e(COMPANY))],
      ["These Terms of Use are also our Terms of Service: both names refer to the same terms.",
       f"They apply when you use our websites, doremi.chat and the idealistic.club plans. By confirming your email "
       f"with doremi.chat or buying a plan, you agree to them. Please also read our {privacy_link}.",
       "We wrote them in plain language. Nothing in them takes away rights you have by law as a consumer."],
      [("who-we-are", "Who we are", [
          f"Our services are provided by {e(COMPANY)}, a company registered in Estonia (registry code {REGISTRY_CODE}), "
          f"{e(ADDRESS)}. In these terms, “we” and “us” mean {e(COMPANY)}, and “you” means the person using our services.",
      ]),
       ("who-can-use", "Who can use doremi.chat", [
          "You must be at least 16 years old. If we learn that someone younger uses doremi.chat, we close their account "
          "and delete its data.",
          "One account per person. You can connect several messaging apps to it, but do not make accounts for other "
          "people or pretend to be someone else.",
          "Keep your email address up to date: it is how doremi.chat recognises you across messaging apps, and how we "
          "help you if you lose access.",
      ]),
       ("how-it-works", "How doremi.chat works", [
          "doremi.chat works inside messaging apps you already use: WhatsApp, Telegram, Messenger, Instagram and Discord, "
          "and on the web at doremi.chat. You talk to it by message, and it answers in the same chat.",
          "As you chat, doremi.chat looks for people who share your interests. That search is your discovery, and "
          "travelling in sheer.wtf changes it too. It can "
          "lead you to channels: groups around a shared interest, made by doremi.chat. A channel has 5 seats, and each "
          "person in it gets a seat: do, re, mi, fa or sol. The others see your username, or only your seat if you'd rather "
          "(<code>Iprofile name off</code>, or the switch in settings). "
          "With vip you can also take a 6th seat (la) in a full channel, and with red or navy a 6th or 7th seat (la or si). "
          "When even those are taken, navy still gets you in: the person without a plan who joined last leaves the "
          "channel, and we tell them. "
          "You are in one channel at a time, 2 with vip and 4 with red: joining one more leaves the one you have been "
          "quiet in the longest. A channel closes after a week without a message: doremi.chat is for meeting people, "
          "not for staying.",
          "A dot by each name says if they're around: green here now, blue flying in sheer.wtf, yellow here today, red "
          "away longer, orange paused, grey without an email yet, purple an AI helper. You can hide yours in settings, "
          "and then you don't see others' either.",
          'You can also add contacts and use the other commands, explained step by step in the chat on the '
          '<a href="/#chat">doremi.chat page</a>.',
          "WhatsApp, Messenger and Instagram only let us message you for 24 hours after your last message. Send / to "
          "keep the chat open.",
      ]),
       ("rules", "How to behave", [
          "When you use doremi.chat, you must not:",
          ul("Harass, threaten, bully or attack anyone for who they are, or encourage violence or self-harm.",
             "Share sexual content involving anyone under 18, or approach anyone under 18 in a sexual way. We report "
             "this to the authorities.",
             "Send sexual or violent content to people who did not ask for it.",
             "Share other people’s private information, or try to find out who someone in a channel really is when "
             "they have not told you.",
             "Pretend to be someone else, including us.",
             "Spam, advertise, sell, or run scams or phishing.",
             "Use bots, scripts or several accounts, or collect other people’s messages or data.",
             "Break the law, or the rules of the messaging app you use doremi.chat in.",
             "Try to break, overload or get around the limits of our services."),
          "If you break these rules, we may remove what you shared, limit your account or close it, depending on how "
          "serious it is. We tell you what we did and why, unless the law or someone’s safety stops us.",
          "Some things are stopped automatically, by what a message means: sexual content involving children, graphic "
          "gore, terrorism and violent extremism, encouraging self-harm or suicide, and explicit sexual content. Such a "
          "message is never delivered, and it is a strike: two in one channel and you are out of it for good. Strikes count for a year: "
          "at three you cannot write for a day, at four for a week, at five for a month, at six your account is closed, "
          "and what was written is kept as evidence. Anything involving "
          "children closes it at once. A closed account’s email, and the apps it used, cannot start another.",
          "If you write about your own struggles, that is never a strike: you get where to find help, and your message "
          "goes as it is.",
      ]),
       ("what-you-share", "What you share", [
          "What you send stays yours. You let us store, process and pass it on only as needed to run doremi.chat: for "
          "example, to show your messages to the people in your channel, and to match you with others. This "
          "ends when your messages are deleted.",
          f"doremi.chat runs on Cloudflare, which stores and processes what you send for us, including matching you "
          f"by interest. Our {privacy_link} lists everyone else who receives anything.",
          "When you and someone add each other as contacts, you both see each other’s username, or phone number on "
          "WhatsApp. Add only people you trust.",
          "The people in a channel can read what you post there. Think before you share something personal: "
          "once others have read it, we cannot make them forget it.",
          "A direct message (@ and a message) goes only to the person you write to. Write to "
          "strangers only to start a real conversation: they can refuse direct messages, mute or block you.",
          "In the chat on the web you can add up to 3 photos to a message. They go to the people in your channel, in "
          "whichever app they use, and are deleted after 30 days. Photos sent outside a channel go nowhere.",
          "You are responsible for what you share, and you must have the right to share it.",
      ]),
       ("safety", "Safety, reports and appeals", [
          "Everyone in a channel is a stranger until you both agree to be contacts. You can mute anyone (!): a stranger "
          "in one channel, and a stranger muted by most of a channel is removed from it; a contact, or anyone by "
          "username or number, everywhere, without them knowing. You can block anyone ($), contacts included, and "
          "choose who can send you requests (* outside a channel).",
          f"To report a person, a message or anything illegal, email us at {tickets}. Tell us what "
          "happened and, if you can, the channel and the person’s name in it. People read every report.",
          "No one at Idealistic reads your conversations, except messages reported to us or when the law requires it.",
          "If we act on your content or account and you disagree, reply to our message or email us, and "
          "a person will look at it again.",
      ]),
       ("ai", "AI features", [
          "Everyone can ask <code>Ibot</code>, the helper, 10 questions a day. Any plan adds 20 a day that also answer about "
          "your discoveries, channels and contacts; pro gives 100 of those, and only those. "
          "The answers are made by AI, so they can be wrong: do not rely on them for important "
          "decisions about a person.",
          "They only use messages posted in channels you share with that person, never those of people "
          "who turned this off with <code>Ibot off</code>. They answer only questions about doremi.chat.",
          "In a quiet channel, our \U0001F916 helpers may talk with you until people come. They are AIs and say so on "
          "every line; what they say can be wrong, and is never advice to rely on. They leave once people are talking.",
          'What pro includes is listed on <a href="/idealistic.club/">idealistic.club</a>.',
      ]),
       ("plans", "Plans and payments", [
          'doremi.chat is free to use within its basic limits. The idealistic.club plans are monthly subscriptions, '
          'all at the same price, each raising different limits and leaving others as they are. You have one plan at '
          'a time. What each plan costs and includes is listed on <a href="/idealistic.club/">idealistic.club</a>.',
          "Payments are handled by Stripe, which sells the plans to you as merchant of record: Stripe takes your "
          "payment, charges VAT or sales tax and sends your receipt, and its own terms also apply to the purchase. "
          "Prices are shown without tax, in euros in Europe and in US dollars elsewhere: Stripe adds the tax of your "
          "country at checkout, and removes VAT, where the law allows, if you buy for a business and give a valid VAT "
          "number.",
          'Promotion codes, such as the ones on <a href="/idealistic.club/#discounts">Discounts</a>, work on every plan. '
          "We do not check whether you are eligible: we trust you.",
          "Plans renew every month until you cancel. You can cancel at any time, and your plan then runs until the end "
          "of the month you paid for. Plans belong to your account and cannot be passed on.",
          "If you subscribe to another plan, it replaces the one you had. If a plan ends, nothing is deleted, but you "
          "cannot add more until you are back under your limits.",
          "Your plan starts as soon as you buy it. At checkout, you ask for it to start straight away and agree that "
          "you then lose your 14-day right of withdrawal. This does not affect your rights if a plan does not work "
          f"as described: for that, email us at {tickets}.",
          "We may change prices for the future. A new subscription price applies from your next billing month after "
          "we tell you, and you can cancel before it does.",
      ]),
       ("messaging-apps", "Messaging apps", [
          "WhatsApp, Telegram, Messenger, Instagram and Discord are run by other companies, and their own terms apply "
          "when you use them. We are not affiliated with them. If one of them limits or ends our access, doremi.chat "
          "may stop working there, and you can connect another app by sending it your email address.",
          "Other companies' names, logos and the looks of their systems (Apple, Microsoft, Google, Sony, Samsung, LG "
          "and others) belong to them. We are not affiliated with them: our pages take their look only so they feel "
          "at home on your device.",
      ]),
       ("names", "Names you rent", [
          "A name on one of our domains is yours to use while you pay for it. It may not point at, mock or pass for a "
          "real person, nor use a well-known person's full name, a brand's or an official body's. A name that does, or "
          "that misleads or harms anyone, is taken down without a refund. Who rents a name is known to us only.",
      ]),
       ("changes", "Changes and availability", [
          "doremi.chat is new, and we keep improving it, so features may be added, changed or removed. If a change "
          "takes away something you paid for, we tell you in advance and, where fair, refund the part you have not used.",
          "We may update these terms. If a change matters, we tell you at least 30 days before it applies. If you do "
          "not agree, you can stop using doremi.chat and delete your account (on the <a href=\"/account/\">Your account</a> page).",
          "We work to keep our services running, but cannot promise they will always be available or free of errors.",
      ]),
       ("ending", "Ending your account", [
          "You can delete your account at any time, on the <a href=\"/account/\">Your account</a> page. This also ends your plans, without a refund unless the "
          "law says otherwise.",
          "Up to 7 accounts can share your email, each with its own plan, kept apart, and never two in the same channel. An extra "
          "account without a plan of its own is paused, then deleted after 30 days; deleting your first account deletes them all.",
          "We may close your account if you seriously or repeatedly break these terms, or if the law requires it, "
          "and we tell you why. An account nobody uses for two years is deleted; when it has an email, we write a month before.",
          "An account closed or paused for breaking these terms gets no refund for its plan or the packs it had, and what "
          f"led to it is kept as evidence (see the {privacy_link}).",
      ]),
       ("liability", "Liability", [
          "We are responsible for harm we cause on purpose or through gross negligence, and for anything the law does "
          "not let us exclude. Beyond that, we are not responsible for what other people say or do, including what "
          "they share with you through doremi.chat, nor for indirect losses. Nothing here limits your rights as a consumer.",
      ]),
       ("law", "Law and disputes", [
          "These terms are governed by the law of Estonia. If you are a consumer in the EU, you also keep the "
          "protection of the law of your own country, and you can go to its courts.",
          f"If something goes wrong, please tell us first at {tickets}: most problems are solved fastest that way. "
          "You can also turn to the Estonian Consumer Disputes Committee (Tarbijavaidluste komisjon).",
      ]),
       contact_section],
      f"The Terms of Use (and Terms of Service) of {COMPANY} for our websites, doremi.chat and the idealistic.club plans.")

# Privacy Policy: written from the doremi.chat spec and the backend (30-day message text, embeddings until /quit,
# embeddinggemma on cloudflare workers ai, request logs and purchases in our postgresql at hetzner, AI reach
# with the Ibot off opt-out, consent by confirming your email) and what the website really does (no analytics; the examples and the country in
# the browser; Cloudflare and Turnstile; emails to us reach Gmail)
legal("privacy_policy", "/legal/privacy_policy/", "Privacy Policy",
      [("Effective Date", "3rd of December 2026"), ("Company", e(COMPANY))],
      [f"This Privacy Policy explains what personal data {e(COMPANY)} collects when you use our websites, doremi.chat "
       "and the idealistic.club plans, why, and what you can do about it.",
       "In short: doremi.chat runs on Cloudflare, and your account, your messages and the numbers that describe "
       "them are stored and processed there. An account without an email is deleted after 24 hours, with everything in it. An account nobody uses for two years is deleted too, with an email a month before when it has one. Your messages are deleted after 30 days, direct messages (@) are delivered and not kept, and "
       "so is our log of the requests our servers receive, kept in our own database at Hetzner, in the EU. No one at "
       "Idealistic reads your conversations unless they are reported. We do not sell your data or show ads. Sign in "
       "on Your account (the person at the top of every page) for a copy of what we keep, or to delete it all."],
      [("controller", "Who is responsible", [
          f"{e(COMPANY)} (registry code {REGISTRY_CODE}), {e(ADDRESS)}, is responsible for your data (the controller). "
          f"For anything about it, email us at {support_link}.",
      ]),
       ("what-we-collect", "What we collect", [
          ul("<strong>Without an email:</strong> writing to doremi.chat starts an account right away, without an "
             "email address. It holds the same data as any account (below, without the email), and it is deleted "
             "automatically 24 hours after it began, with everything in it, unless you add and confirm an email "
             "first. While an email you sent waits for its code, what you write meanwhile is only turned into numbers "
             "that describe its topics, kept for 30 days at most, and joins your account once it's confirmed.",
             "<strong>Your account:</strong> the ID a messaging app gives us (your phone number on WhatsApp; your user "
             "ID and username elsewhere), your email address and the apps you connected.",
             "<strong>Your messages:</strong> what you send to doremi.chat and post in channels: text, "
             "images, voice messages and videos. In the chat on the web, that includes up to 3 photos per message.",
             "<strong>Interest data:</strong> numbers that describe the topics of your messages (embeddings), and "
             "your discoveries.",
             "<strong>Your connections and settings:</strong> contacts and requests, blocks and mutes, channels, your "
             "request and notification settings, and whether you let AI use your messages.",
             "<strong>Plans:</strong> which plans you have, and when they start and end. Stripe tells us about your "
             "payment, but we never see your card details.",
             "<strong>Support:</strong> what you email us, or send us from the contact page while signed in, and the "
             "email address we answer.",
             "<strong>The release list:</strong> if you ask to hear when doremi.chat is out in your apps, your email "
             "address, kept only to email you once then. It joins the list only once you click the link we email "
             "it, and every email from the list has a link to leave it, which deletes the address.",
             "<strong>Request logs:</strong> a record of every request our servers receive, from the chat on the web "
             "or a messaging app: when it came, your IP address, country and network, your browser, which account it "
             "was for, and what it carried, including your messages. Never passwords, sign-in codes, keys or the "
             "photos and voice messages themselves.",
             "<strong>Safety records:</strong> when an account starts, at each sign-in, and when a message breaks the "
             "rules (a strike), writing is paused or an account is closed for harm: when, the account’s email and app "
             "accounts (Telegram, WhatsApp number, Discord, Instagram, Messenger), your IP address, rough location and "
             "network, your browser and device, and a random id this browser keeps, so the same browser is recognised. "
             "For a message, also what was written and what our checks said about it (never images of child abuse: "
             "only a fingerprint of the image and the report). They are kept to stop abuse, to recognise someone "
             "closed for harm who comes back, to settle disputes (like a card dispute, with the payment company) and "
             "when the law asks. Payments themselves stay with Stripe, which keeps its own payment records.",
             "<strong>Our websites:</strong> technical data needed to deliver them safely, like your IP address and "
             "browser, handled by Cloudflare. We use no analytics or tracking."),
          "If you use the microphone in the chat on the web, your browser turns your speech into text before anything "
          "is sent. Depending on your browser, its maker may process your voice to do that (Google in Chrome, Apple in "
          "Safari, under their own privacy policies). We only receive the text, and only if you send it.",
          "A voice message you record in the chat on the web is changed in your browser while it records (a different "
          "pitch and a radio sound), so your voice as it was is never sent or kept. Only accounts with an email can send "
          "them. On our side, an AI model run by Cloudflare turns it into text, only to check it against our rules and "
          "to describe its topics, like a written message. That text is shown to no one and isn't kept once the message "
          "is sent, except in a safety record when the message breaks the rules.",
          "We never ask for your real name. Please do not share sensitive things about yourself, like your health, "
          "beliefs or sexuality, unless you are happy for others to see them. If you do, they are part of what "
          "doremi.chat uses to match you: by confirming your email, you explicitly agree to that.",
      ]),
       ("why", "Why we use it", [
          ul("<strong>To run doremi.chat for you</strong> (your account, messages, matching, channels, "
             "contacts and plans): this is needed to provide the service you asked for.",
             "<strong>To match you by what you send</strong>, including anything sensitive you choose to share: your "
             "explicit consent, given by confirming your email.",
             "<strong>To email you, at most once a day, about messages nothing else could bring you</strong> (your app "
             "past its 24 hours, and no notifications in a browser): part of running the service you asked for. Turn it "
             "off on the Your account page, or with the link in the email, no sign-in needed.",
             "<strong>To let people you share a channel with ask AI about your messages there</strong>, and the "
             "\U0001F916 helpers answer you in a quiet channel: our legitimate interest in offering these features, which "
             "you can turn off with <code>Ibot off</code> at any time.",
             "<strong>To match you by where you travel in sheer.wtf</strong> (the places you dock at or fly close "
             "past change your discovery, as messages do), and <strong>to show your username and your dot</strong> to "
             "the people in your channels: our legitimate interest in helping people meet. Turn each off in settings: "
             "travel then still lists where you've been, without changing your discovery.",
             "<strong>To keep doremi.chat and our websites safe</strong>, stop abuse and handle reports: our legitimate "
             "interest, and our duties under the EU Digital Services Act.",
             "<strong>To find and fix what goes wrong</strong>, and to look back at what happened when something did: "
             "the request logs, our legitimate interest in a service that works and is safe.",
             "<strong>To answer your emails</strong>: our legitimate interest in helping you, or our agreement "
             "with you when it is about your account or plan.",
             "<strong>To keep the records the law requires</strong>, such as about purchases: a legal obligation."),
          "We do not sell your data, use it for advertising, or show ads.",
      ]),
       ("ai", "Matching and AI", [
          "To match you, what you send us is turned into embeddings: lists of numbers that describe what it is about. "
          "This happens in Cloudflare (Workers AI), with EmbeddingGemma, an open-source model made by Google and run by "
          "Cloudflare: Google does not receive your messages. Just before that, so that slang, nicknames and names are "
          "understood too, a language model (Gemma 4, with Llama 4 Scout when it's busy, also run by Cloudflare) "
          "writes one line in plain words about what your message means, and it is turned into numbers with it. That "
          "line is never kept, never shown to anyone, and is not an answer to you. We use the embeddings to find people and channels with "
          "similar interests, keep them in Cloudflare, and never show them to anyone. To put the closest channels in "
          "order, the same model then reads your message as a question and each one's name and latest messages as the "
          "answer, to see which conversation it belongs in; nothing of that is kept. Messages of people who turned the "
          "AI off are never read this way, theirs or others'. When your discoveries are close "
          "to someone else's, either of you may be told, now and then, which channel the other is in: never who they "
          "are, at most a couple of times a day, and never while your notifications are paused. Cloudflare’s terms for "
          "Workers AI say that it does not use what we send it to train AI models.",
          "<code>Ibot</code>, the helper, answers with Gemma 4, or gpt-oss-120b, made by OpenAI, when Gemma is busy, both "
          "run by Cloudflare (Workers AI): Google and OpenAI do not receive your questions or messages. Anyone can ask "
          "it 10 questions a day. "
          "It gets your question and, when you are in a channel, its latest 20 messages (withheld for anyone who "
          "turned this off with <code>Ibot off</code>). Only you see its answers, every one says it comes from an AI, and it never "
          "takes a seat or becomes anyone's contact.",
          "With any plan, <code>Ibot</code> also answers about the asker's own discoveries, channels and contacts, 20 "
          "questions a day, or 100 with pro. Then it also gets their discoveries, the usernames of their contacts and the channels they are in, "
          "and only the messages that person may use: messages posted in channels they share with you, at most the "
          "last 50 of each, and never those of people who turned this off with <code>Ibot off</code>: theirs show as "
          "\u201c[withheld by its author]\u201d.",
          "<strong>The \U0001F916 helpers:</strong> when you write in a channel where it's been quiet and nobody answers, two or "
          "three of our AI helpers (Plus, Vip, Red, Navy, Pro, Pink, Blue) may come and talk with you until people do. They "
          "get the channel's latest 14 messages, without those of anyone who turned this off with <code>Ibot off</code>, "
          "and answer with Gemma 4, run by Cloudflare (Workers AI). Every line of theirs is marked \U0001F916, they never "
          "take a seat or become anyone's contact, and they leave once two people are talking. For something true to "
          "say, they look up the channel's topic on Wikipedia (Wikimedia Foundation): only the channel's name is sent, "
          "never anyone's messages. What they say is kept with how it was made, so it can be checked later.",
          "The same embeddings are also compared, automatically, with descriptions of what’s never allowed (see the "
          "Terms of Use). This can stop a message, take you out of a channel, pause your writing for a day or close "
          "your account; we keep that it happened, the kind and when, and the message as a safety record (see How long "
          "we keep it). You can always ask a "
          "person to look at it again: reply to our message or email us.",
      ]),
       ("groups", "idealistic.chat in a group", [
          "An admin of a Telegram group or a Discord server can add idealistic.chat, our topic keeper, to keep it on a topic they set "
          "(<code>/topic</code>). Then every message in that group or channel is turned into an embedding (see Matching and AI) "
          "and compared with the topic and with what’s never allowed. You don’t need a doremi.chat account for this, and "
          "it happens only where an admin added it, which idealistic.chat says in the group when it arrives.",
          "We don’t keep the messages. We keep only the topic, its embedding, numbers for how close recent messages were, "
          "and how many of each person’s messages were off the topic or not allowed, by their Telegram or Discord user id. "
          "A message far from the topic may get a short reply that disappears, or, if the admin chose it, be taken out of "
          "the group, and its writer told privately where it fits. Anything never allowed is taken out. If an admin turned "
          "on reports, that admin is told privately when a message is off the topic: who wrote it, what it said, how many "
          "of theirs were, and its link.",
          "Admins can let doremi.chat point people to their group, with an invite link: then its topic is shown to "
          "people whose interests are close to it. Removing idealistic.chat from the group stops all of this.",
      ]),
       ("who-sees-it", "Who can see your data", [
          "<strong>Other people:</strong> the people in a channel see what you post there, under your username, "
          "or only your seat (do, re…) if you turn that off (<code>Iprofile name off</code>, or the switch in "
          "settings). They never see your phone number or email address. Once you and someone add each other as "
          "contacts, you both see each other’s username, or phone number on WhatsApp, so add only people you trust. "
          "We never show your email address to anyone.",
          "<strong>Your dot:</strong> the people in your channels and your contacts see a dot by your name: green "
          "while you're here, blue while you fly in sheer.wtf, yellow within a day, red after that, orange while "
          "paused, grey without an email. We keep only when you were last here, and where, for it. Hide it in "
          "settings, and then you don't see others' either.",
          "<strong>Eclipses in sheer.wtf:</strong> now and then one hints that someone whose interests are close to "
          "yours is talking nearby. It uses your discovery and never names anyone. Hiding your dot keeps you out of "
          "them, and out of your contacts' space stations too.",
          "<strong>Visitors to sheer.wtf:</strong> anyone there can read the recent messages of an open channel, "
          "each shown under its writer's seat (do, re…). Signed in, people see the usernames there as in the "
          "channel, unless the writer turned theirs off. Never your name, phone number or email address. Messages "
          "between contacts never show there.",
          "<strong>Service providers</strong> who process data for us, under contracts that protect it. doremi.chat "
          "runs on Cloudflare, and your account, messages, embeddings and photos are stored and processed there. "
          "Apart from Cloudflare, only these receive anything:",
          ul("Cloudflare: the doremi.chat backend and its storage (your account, messages, embeddings, and photos "
             "sent in the chat on the web, which are stored only in the EU), turning messages into embeddings and answering <code>Ibot</code> (Workers AI), the emails with your "
             "sign-in codes and links and the release list's, spam protection (Turnstile) and the delivery of our websites.",
             "Hetzner: the servers our website and our own database run on, in the EU. The database keeps the "
             "request logs (for 30 days) and the records of your plans.",
             "Stripe: payments, as merchant of record. Stripe is also responsible for the payment data it collects, "
             "and tells our database which plans you bought.",
             "Google: Gmail, where emails to us arrive and our replies are sent from.",
             "Google, Microsoft, Apple, Discord and Telegram, only if you sign in with one of them: it tells us your "
             "email address and that it confirmed it (Telegram: your Telegram account, no email). We ask for nothing "
             "else, and tell them nothing about you."),
          "<strong>Messaging apps:</strong> the app you use doremi.chat in carries your messages to us and back, "
          "under its own privacy policy: Telegram now, and WhatsApp, Messenger and Instagram (Meta) and Discord "
          "when doremi.chat comes to them.",
          "<strong>Push services:</strong> notifications reach your device through your browser’s push service "
          "(Google for Chrome, Mozilla for Firefox, Apple for Safari, Microsoft for Edge). They are encrypted for "
          "your browser, so the push service cannot read them.",
          "<strong>Authorities:</strong> only when the law requires it, or to protect someone from serious harm.",
      ]),
       ("transfers", "Data outside the EU", [
          "Cloudflare, Stripe, Google, the messaging apps and the push services may process data outside the EU, mainly in the United States. We rely on the "
          "EU-US Data Privacy Framework where the provider is certified, and on the European Commission’s standard "
          "contractual clauses otherwise.",
      ]),
       ("how-long", "How long we keep it", [
          ul("<strong>Messages</strong> (text, images, voice messages and videos): 30 days, then deleted.",
             "<strong>Embeddings, discoveries, contacts and settings:</strong> until you delete your account. "
             "So are the places you docked at or flew close past in sheer.wtf (the last 500) and where each saved "
             "discovery was saved, and when you were last here, for the dot others see by your name. "
             "Pausing notifications (0%) keeps them as they are.",
             "<strong>Plan records:</strong> as long as accounting law requires (7 years in Estonia), even after you "
             "delete your account. Stripe keeps its own payment records.",
             "<strong>Support emails:</strong> as long as needed to help you, and no longer than 2 years after the "
             "last message.",
             "<strong>Reports and actions on accounts:</strong> as long as needed for safety and to answer appeals.",
             "<strong>Request logs:</strong> 30 days, then deleted, sooner if they grow too large. They expire on their "
             "own, also after you delete your account. For yours, email us.",
             "<strong>Safety records:</strong> 3 years, also after you delete your account, as disputes and claims "
             "can come that late; for an account closed for harm, 7 years.",
             "<strong>Website technical data:</strong> briefly, by Cloudflare, for security."),
          "When you delete your account, we delete it and everything linked to it within 30 days, including the "
          "messages you posted in channels, except the safety records and what the law requires us to keep.",
      ]),
       ("your-rights", "Your rights", [
          ul("<strong>Get a copy</strong> of your data: on the <a href=\"/account/\">Your account</a> page, picking what you want in it.",
             '<strong>Delete</strong> it: on the <a href="/account/">Your account</a> page, or see <a href="/legal/user_data_deletion/">Data deletion</a>.',
             "<strong>Correct</strong> it: change your email by sending your current one, a space and the new "
             "one, or ask us.",
             "<strong>Object:</strong> turn off AI use of your messages with <code>Ibot off</code>; your username, "
             "your dot and travel changing your discovery in settings; or object to anything we do based on our "
             "legitimate interest.",
             "<strong>Withdraw your consent:</strong> delete your account, on the <a href=\"/account/\">Your account</a> page. This does not affect what we did "
             "before.",
             "<strong>Restrict</strong> how we use your data, or <strong>move</strong> it elsewhere: email us."),
          f"We answer within one month. You can also complain to the Estonian Data Protection Inspectorate "
          f'(Andmekaitse Inspektsioon, <a href="https://www.aki.ee/en">aki.ee</a>) or the authority in your country.',
      ]),
       ("age", "Age", [
          "doremi.chat is for people aged 16 and over. If we learn that someone younger has an account, we delete it. "
          f"If you think a child uses doremi.chat, tell us in {tickets}.",
      ]),
       ("security", "Security", [
          "Data is encrypted on its way to us and kept with providers that protect it. Only the people who need it to "
          "run doremi.chat can reach it. If a breach puts your data at risk, we tell the authority and, where "
          "required, you.",
      ]),
       ("cookies", "Cookies and your browser", [
          "Our websites keep the doremi.chat examples they show in your browser’s storage, and, for one visit, your "
          "country, for prices. That stays on your device. When you sign in to the chat on the web, your browser also keeps your sign-in there (a random key, "
          "never your email’s code) until you sign out, or for 30 days without use. Signing out of an account without an email "
          "keeps that key until the account is deleted, so you can continue where you left off; Forget it, on your account page, removes it. Signing in with Google, Microsoft, Apple or Discord sets one cookie for 10 minutes, to "
          "check it’s you coming back from them. We use no tracking or advertising cookies. Cloudflare may set cookies needed for security, and the "
          "spam check on our forms (Cloudflare Turnstile) looks at your browser to tell people from bots.",
      ]),
       ("changes", "Changes", [
          "If we change this policy in a way that matters, we tell you in doremi.chat before it applies. The date at "
          "the top shows when it last changed.",
      ]),
       contact_section],
      f"How {COMPANY} handles personal data on our websites, doremi.chat and the idealistic.club plans.")

legal("user_data_deletion", "/legal/user_data_deletion/", "User Data Deletion",
      [("Effective Date", "6th of September 2025"), ("Contact", '<a href="/idealistic.help/#contact">idealistic.email</a>')],
      [],
      [("doremi-chat", "In doremi.chat", [
          "Open <a href=\"/account/\">Your account</a> (the person at the top of every page) and sign in. Delete my account asks you to confirm, then "
          "deletes your account and everything linked to it within 30 days, except what the law requires us to keep. "
          "Download a copy there first if you want one.",
      ]),
       ("where-it-is", "Where your data is", [
          "doremi.chat runs on Cloudflare: your account, your messages, the numbers that describe them (embeddings) "
          "and the photos you send are stored and processed there, and deleting your account deletes them there. "
          "The photos you send in the chat on the web are stored only in the EU (Cloudflare R2, EU jurisdiction).",
          "Our log of the requests our servers receive is kept in our own database, at Hetzner in the EU, and "
          "deletes itself after 30 days. The records of your plans stay there as long as accounting law requires. "
          'The <a href="/legal/privacy_policy/#who-sees-it">Privacy Policy</a> lists everyone else who receives '
          "anything.",
      ]),
       ("how-to-request", "How to request deletion", [
          f"Please email us at {support_link} and include any relevant details, such as the email addresses, usernames and full names you have used with our services.",
          "We may ask for additional information or additional processes to be completed to verify that it is you making this request.",
          "We will find any correlated information and process your request as soon as possible, confirming to you once the deletion has been completed.",
      ]), contact_section],
      f"How to ask {COMPANY} to delete your data.")
trademark_card = record_card("trademark", "Trademark", "The official record.",
                             [("Trademark", BRAND), ("Number", e(TRADEMARK_NUMBER)), ("Office", "EUIPO, European Union"), ("Owner", e(COMPANY))],
                             "View on EUIPO", TRADEMARK_URL,
                             f"{BRAND} is an EU trademark, registered with the European Union Intellectual Property Office (EUIPO).")
# what the footer says, at the end of the about page (the company's): the system looks end pages with their content, the
# plain look keeps the footer. the same words as the footer
def about_cards():
    def links(items):
        return "".join(f'<li><a href="{e(href)}">{e(text)}</a></li>' for key, text, href in items)
    lists = f'<nav class="foot-links" aria-label="More"><ul class="foot-list">{links(FOOT_NAV)}</ul><ul class="foot-list">{links(LEGAL_NAV)}</ul></nav>'
    words = (f"<p>&copy; {YEAR} {e(COMPANY)}, a private limited company registered in Estonia under registry code {REGISTRY_CODE}, {e(ADDRESS)}. All rights reserved.</p>\n"
             f"<p>{BRAND} is a trademark of {e(COMPANY)}, registered with the European Union Intellectual Property Office under no. {TRADEMARK_NUMBER}. Other companies' names, logos and looks belong to them; we are not affiliated with them.</p>\n"
             f'<p>About <a href="/vagdedes/">our creator</a>: <a href="https://vagdedes.com"{NOOPENER}>Spartan AntiCheat</a>.</p>')
    return f'<section class="section"><div class="about-app">{cards([lists, words], 420, "raised")}</div></section>'


# this website: what site.js and the looks add, said in plain html, so it's known even where they don't load
WEBSITE_MORE = ("Any of them can be picked under Look, in your account. It installs as an app, on your Home Screen or "
                "in your Dock, follows your device in light and dark, and is written by hand.")


def website_section():
    systems = "\n".join(f"<li><b>{e(look_heading(system))}</b>: {e(', '.join(name for _, name, _ in looks))}</li>"
                        for system, looks in LOOKS if system != "Automatic")
    return section("website", "This website", "Each device's own look.", card(f"""<p>{e(WEBSITE_LINE)}</p>
<ul>
{systems}
</ul>
<p>{e(WEBSITE_MORE)}</p>
{pill("Install the app", "/idealistic.app/#install", "soft", "s")}"""),
                   "How this website looks on this device: like its own apps, like another system's or an older one, or plain.")


# what we make, before the records: each product's line from the bell's getting to know us
def made_section():
    items = [f'{tile(key, key, 48)}<div class="sp-12"></div><span class="title"><a href="{href}">{e(name)}</a></span>'
             f'<p class="muted">{e(BELL_NOTES[key])}</p>' for key, name, href in NAV if name in PRODUCTS]
    return section("what-we-make", "What we make", "Our products.", cards(items, 260))


record_page("/about/", "Company",
            f"{e(COMPANY)}<br><span>Registered in Estonia.</span>",
            f"{BRAND} is made by {e(COMPANY)}, a company registered in the Estonian Business Register.",
            "Company", "The official record.",
            [("Name", e(COMPANY)), ("Registry code", e(REGISTRY_CODE)), ("VAT number", VAT_NUMBER), ("Address", e(ADDRESS))],
            "View in the Estonian Business Register", COMPANY_DETAILS,
            f"{COMPANY}, registry code {REGISTRY_CODE}, registered in Estonia, and {BRAND}, EU trademark no. {TRADEMARK_NUMBER}. "
            "And how this website is made: each device's own look, an app to install, back to Internet Explorer 11.",
            f'<section class="section" id="trademark"><div class="prose">{trademark_card}</div></section>'
            + section("find-us", "Where to find us", "Our accounts.",
                      card("<ul>" + "".join(f'<li>{e(n)}: <a href="https://idealistic.company/{s}"{NOOPENER}>{e(h)}</a></li>' for n, h, s, _ in COMPANY_LINKS) + "</ul>"))
            + website_section() + work_sections + about_cards(),
            "Holds our rights and helps with online distribution.", key="company",
            extra=ld({"@graph": [ORGANIZATION, WEBSITE, {"@type": "AboutPage", "url": SITE + "/about/", "about": PUBLISHER, "isPartOf": {"@id": WEBSITE["@id"]}}]}),
            before=made_section())



# error pages
for code, h1, lead in [
    ("401", "Sign-in<br><span>required.</span>", "You need to be signed in to see this page."),
    ("403", "Access<br><span>denied.</span>", "You do not have permission to see this page."),
    ("404", "Page not<br><span>found.</span>", "The page you are looking for does not exist or has moved."),
    ("500", "Something<br><span>went wrong.</span>", "An error happened on our side. Please try again in a moment."),
]:
    page(f"/{code}/", f"Error {code} | {BRAND}", lead, "",
         hero(f"Error {code}", h1, e(lead), pill("doremi.chat", "/", icon_name="doremi"), center=True), index=False)


# ---------- Club: five plans, one price, a page for each (idealistic.pro is Club with pro picked) ----------
# every limit side by side: (what, free, then each plan in PLANS order: plus, vip, red, navy, pro, pink, blue).
# True: it has it
LIMITS = [
    ("Saved searches for people", 10, 50, 10, 10, 10, 10, 10, 10),
    ("Contacts", 20, 100, 20, 20, 20, 20, 20, 20),
    ("Channels at once", 1, 1, 2, 4, 1, 1, 1, 1),
    ("Seats in a full channel", 0, 0, 1, 2, 2, 0, 0, 0),
    ("How closely messages must match you (%)", 70, 70, 70, 60, 80, 70, 30, 70),
    ("A seat even when those are taken", False, False, False, False, True, False, False, False),
    ("Ibot questions, a day", 10, 10, 10, 10, 10, 100, 10, 10),
    ("Ibot on your own channels too, a day", 0, 20, 20, 20, 20, 100, 20, 20),
    ("Quiet channels stay open 4 weeks, not 1", False, False, False, False, False, False, False, True),
    ("Busy channels nearby, from further away", False, False, False, True, False, False, False, False),
    ("Wormholes anywhere in sheer.wtf", False, False, False, True, False, False, False, False),
    ("Travel in sheer.wtf counts double", False, False, False, True, False, False, False, False),
    ("Links bring a friend into full channels", False, False, True, False, False, False, False, False),
    ("First to hear of new channels", False, False, True, False, False, False, False, False),
    ("An entrance when you join", False, False, True, False, False, False, False, False),
    ("Write to strangers directly", False, False, True, False, False, False, False, False),
    ("Only what you write shapes your discovery", False, True, False, False, False, False, False, True),
    ("Skip songs on Radio", False, True, True, True, True, True, True, True),
    ("Channel links work a month, not a week", False, True, True, True, True, True, True, True),
]


# a card's rows: good at in green, gives up in red, as free in gray, each with its hint
def plan_rows(pros, cons, same):
    def row(cls, tick, x):
        return f'<li{cls}>{tick}{saved_term(e(x))}{hint(HINTS[x]) if x in HINTS else ""}</li>'
    return "\n".join([row("", f'<span class="tick pro" title="Good at">{icon("check")}</span>', x) for x in pros]
                     + [row(' class="con-row"', '<span class="tick con" title="Gives up">&minus;</span>', x) for x in cons]
                     + [row(' class="same-row"', '<span class="tick same" title="As free">&middot;</span>', x) for x in same])


def plan_card(slug, picked):
    who, pros, cons, same = CHARACTER[slug]
    # what every plan has (ibot, the radio, links) is said once, above the cards: here only the plan's own
    mark = " " + badge("Picked", slug) if slug == picked else ""
    # no checkout yet: it says so, instead of a link that goes nowhere
    buy = (pill("Subscribe", CHECKOUT[slug], grad=f"g-{slug}", icon_name="arrow")
           if slug in CHECKOUT else '<span class="btn soon" aria-disabled="true">Soon</span>')
    sent = share(PLAN_NAME[slug], f"{PLAN_NAME[slug]}, {who}: a doremi.chat plan.", f"/idealistic.{slug}/#{slug}")
    return f"""<span id="{slug}"></span>{sent}{badge(who)}{mark}
<span class="plan-name ink-{slug}"><a href="/idealistic.{slug}/">{PLAN_NAME[slug]}</a></span>
<span class="price">{money(PLAN_PRICE)}</span> <span class="per"><span class="muted">a month + <span class="tax">VAT</span></span></span>
<ul class="ticks">
{plan_rows(pros, cons, same)}
</ul>
{buy}"""


# every plan: FREE, and what each adds to it. said once, before the cards
def every_card():
    return f"""<span class="plan-name">Every plan</span>
<p class="muted">Includes FREE, and adds:</p>
<ul class="ticks">
{plan_rows(EVERY_PLAN, [], [])}
</ul>
<p class="muted small">Pro gives 100 Ibot questions a day, wherever you ask.</p>"""


def glance():
    out = []
    for what, *values in LIMITS:
        assert len(values) == len(PLANS) + 1, what
        most = max(int(v) for v in values) or 1
        rows = "\n".join(
            f'<tr><td class="name ink-{name}">{PLAN_NAME.get(name, "Free")}</td><td><div class="bar">'
            + (f'<span class="bg-{name}" style="width: {max(3, 100 * int(v) / most):.1f}%"></span>' if v else "")
            + f'</div></td><td class="value">{"yes" if v is True else f"{v}%" if what.endswith("(%)") else f"{v:,}" if v else "&mdash;"}</td></tr>'
            for name, v in zip(["free", *PLANS], values))
        out.append(f"""<span class="title">{saved_term(e(what.replace(" (%)", "")))}</span>
<table class="bars">
{rows}
</table>""")
    return cards(out, 300)


# FREE: no plan at all, not a character, just free. it has its pros and cons too, and costs nothing
FREE_CHARACTER = (None, ["Costs nothing", "Channels, contacts and notifications, all of it"],
                  ["Only 10 saved searches for people", "Only 20 contacts", "1 channel at a time", "No seat in a full channel",
                   "How closely messages must match you: 70%"], [AI_BOT])


def free_card():
    who, pros, cons, same = FREE_CHARACTER
    rows = plan_rows(pros, cons, same)
    sent = share("FREE", "FREE: doremi.chat, and it costs nothing.", "/idealistic.club/#free")
    return f"""<span id="free"></span>{sent}{badge(who) if who else ""}
<span class="plan-name ink-free">FREE</span>
<span class="price">{money("0")}</span> <span class="muted">always</span>
<ul class="ticks">
{rows}
</ul>
{pill("Start free", "/", "soft", icon_name="doremi")}"""


# discounts, told before anyone buys: the codes work on every plan
DISCOUNT_NOTE = (f'Student, teacher, non-profit, open-source, creator, or the price is too much? Take a code from '
                 f'<a href="/idealistic.club/#discounts">Discounts</a> and enter it at checkout. It works on every plan, and '
                 f'we don\'t ask for proof.')


DOREMI_ABOUT = (f"doremi.chat: meet people who share your interests. Free on the web now, and soon in WhatsApp, Telegram, "
                f"Messenger, Instagram and Discord. Made by {COMPANY}.")


def plan_line(slug):
    who, pros, cons, _ = CHARACTER[slug]
    return f"idealistic.{slug}, {who}. Good at: " + ", ".join(x.lower() for x in pros) + ". Gives up: " + ", ".join(x.lower() for x in cons) + "."


# the messaging apps doremi.chat is open in now: only these are told to search engines (the rest say "soon")
LIVE_APPS: list[str] = []
# for search engines: doremi.chat, where it runs (the web, installed on each device, and the apps it's open in), how
# to install it, what it looks like, and its plans, free and the seven, each a month, without vat
DOREMI_APP = {"@type": "WebApplication", "@id": SITE + "/#app", "name": "doremi.chat", "url": SITE + "/",
              "description": DOREMI_ABOUT, "applicationCategory": "SocialNetworkingApplication",
              "operatingSystem": ", ".join(["Web"] + [d for _, name, _, _ in INSTALL_DEVICES for d in name.split(" and ")] + LIVE_APPS),
              "browserRequirements": "A current Chrome, Edge, Firefox, Safari or Samsung Internet.",
              "isAccessibleForFree": True, "image": SITE + "/assets/img/icon-600.png", "publisher": PUBLISHER,
              "installUrl": SITE + "/idealistic.app/#install",
              "screenshot": [SITE + "/assets/img/screen-wide.png", SITE + "/assets/img/screen-narrow.png"],
              "offers": [{"@type": "Offer", "name": "Free", "price": "0", "priceCurrency": "EUR", "description": FREE_LIMITS[0].upper() + FREE_LIMITS[1:] + "."}]
              + [{"@type": "Offer", "name": f"idealistic.{s}", "url": f"{SITE}/idealistic.{s}/", "description": plan_line(s),
                  "price": PLAN_PRICE, "priceCurrency": "EUR",
                  "priceSpecification": {"@type": "UnitPriceSpecification", "price": PLAN_PRICE, "priceCurrency": "EUR",
                                         "unitText": "month", "valueAddedTaxIncluded": False}} for s in PLANS]}


def club_page(path, picked=None):
    # plans open soon: said once, above the cards, with the way to start free
    soon = f'<p class="big">{PLANS_SOON} <a href="/">{START_FREE}</a></p>' if not CHECKOUT else ""
    if picked:
        who, pros, cons, _ = CHARACTER[picked]
        title = f"idealistic.{picked}, {who} | Club | {BRAND}"
        description = (f"idealistic.{picked}, {who}: a doremi.chat plan at €{PLAN_PRICE} a month + VAT. Good at: "
                       + ", ".join(x.lower() for x in pros) + ". Gives up: " + ", ".join(x.lower() for x in cons) + ".")
        # a plan's own page: its card, the plans side by side, and the others. the rest is club's
        others = " ".join(pill(PLAN_NAME[s], f"/idealistic.{s}/", "soft", "s", grad=f"g-{s}") for s in PLANS if s != picked)
        body = (hero("Club", f"{PLAN_NAME[picked]}<br><span>{e(who[:1].upper() + who[1:])}.</span>",
                     f"A plan for doremi.chat, {money(PLAN_PRICE)} a month. Every plan includes FREE.")
                + soon + gap(12)
                + '<div class="prose">' + card(plan_card(picked, picked)) + "</div>"
                + section("glance", "At a glance", "Every limit, side by side.", glance())
                + section("other-plans", "Other plans", "Seven characters. One price, or none.",
                          others + " " + pill("FREE", "/idealistic.club/#free", "soft", "s")
                          + gap(12) + pill("All of Club", "/idealistic.club/", "page", "s", "club")))
    else:
        title = f"Club | {BRAND}"
        description = ("idealistic.club: seven plans for doremi.chat, " + f"€{PLAN_PRICE} a month each, each with its own character: "
                       + ", ".join(f"{s} ({CHARACTER[s][0]})" for s in PLANS) + ". Prices without VAT.")
        picker = " ".join(pill(PLAN_NAME[s], f"/idealistic.{s}/", "soft", "s", grad=f"g-{s}") for s in PLANS)
        body = (hero(None, "Club<br><span>Seven characters. One price, or none.</span>",
                     f"Plans for doremi.chat. Seven at {money(PLAN_PRICE)} a month, and FREE at nothing. Each has its own "
                     "character: what it's great at, and what it gives up. None is perfect, that's why they cost the "
                     "same. One at a time: switch whenever you like. With sheer.wtf (coming soon), your Club plan counts in both.",
                     picker)
                + section("plans", "Plans", "Pick your character.",
                          soon + f'<p class="discount-note">{DISCOUNT_NOTE}</p>' + gap(12)
                          + cards([every_card()] + [plan_card(s, picked) for s in PLANS] + [free_card()], 300))
                + section("glance", "At a glance", "Every limit, side by side.", glance())
                + discount_sections()
                + section("paying", "Paying", "How it works.", card(f"""<p class="muted">Prices are without VAT or sales tax: your country's is added at checkout, and if you buy for a business, you can enter your VAT number there to remove it. Plans renew every month until you cancel. One plan at a time: switching ends the one you had. If a plan ends, nothing is deleted: you just cannot add more until you are back under your limits.</p>
{pill("What doremi.chat does", "/", "soft", icon_name="doremi")}""")))
    page(path, title, description, "club", body, extra=ld(DOREMI_APP))


club_page("/idealistic.club/")
for slug in PLANS:
    club_page(f"/idealistic.{slug}/", slug)


# ---------- Email: write to us, signed in from here, or from your own email ----------
# a subject and a message can be started here (work's apply buttons start them). signed in with an email, send sends
# it from here and we answer that email. otherwise one tap opens it, written, in gmail, outlook, yahoo or the mail app
# on this device, with our address copied too (email.js keeps the links up to date as you type)
MAILERS = [
    ("Gmail", "gmail", "https://mail.google.com/mail/?view=cm&fs=1&to={to}&su={subject}&body={body}"),
    ("Outlook", "outlook", "https://outlook.live.com/mail/0/deeplink/compose?to={to}&subject={subject}&body={body}"),
    ("Outlook for work or school", "office", "https://outlook.office.com/mail/deeplink/compose?to={to}&subject={subject}&body={body}"),
    ("Yahoo Mail", "yahoo", "https://compose.mail.yahoo.com/?to={to}&subject={subject}&body={body}"),
    ("Your mail app", "app", "mailto:{to}?subject={subject}&body={body}"),
]
MAILER_TILES = {"gmail": "sales", "outlook": "email", "office": "company", "yahoo": "ai", "app": "brand"}


def mailer(name, key, link):
    href = link.format(to=SEND_EMAIL, subject="", body="")
    away = "" if key == "app" else ' target="_blank" rel="noopener"'
    return (f'<a class="link-row" href="{e(href)}" data-mailer="{e(link)}"{away}>{tile("mail", MAILER_TILES[key], 48)}'
            f'<span><span class="title">{e(name)}</span><span class="muted small">Opens it written, ready to send, and copies our address</span></span></a>')


email_main = f"""{label("Write to us")}
<form id="email-start" onsubmit="return false" data-api="{API}">
<div class="row">{label('<label for="email-subject">Subject (optional)</label>', True)}
<input class="field" id="email-subject" maxlength="200" placeholder="What it's about"></div>
<div class="row">{label('<label for="email-body">Message</label>', True)}
<textarea class="field" id="email-body" rows="6" maxlength="1800"{QUIET_FIELD} placeholder="Write here…"></textarea></div>
</form>
<div id="send-in" hidden>{action("Send", "solid", "s", "send", ' id="send-it"')} <span class="muted small" id="send-status" role="status"></span>
<p class="muted small">We answer <b id="send-email"></b>, the email on your account.</p></div>
<div id="send-out"><p class="muted small">Sign in to send it from here, and we answer the email on your account. Or send it from your own email.</p>
{pill("Sign in", "/account/", "solid", "s", "user")}</div>
<div id="send-none" hidden><p class="muted small">Your account has no email yet, so we'd have nowhere to answer. Add one on <a href="/account/">your account</a>, or send it from your own email.</p></div>"""

email_side = f"""{label("Or from your own email")}
<p class="address"><a href="mailto:{SEND_EMAIL}">{SEND_EMAIL}</a></p>
<button type="button" class="btn soft s" id="copy-address">{icon("doc")}Copy the address</button> <span class="muted small" id="copy-status" role="status"></span>
<div class="sp-16"></div>
<div class="mailers">
{NL.join(mailer(*m) for m in MAILERS)}
</div>
<div class="sp-16"></div>
{label("Replies", True)}
<p class="fixed">We always reply from {REPLY_EMAIL} {icon("lock")}</p>
<p class="muted small">{e(REPLY_HINT)} {e(SUPPORT_NOTE)}</p>"""

# ---------- help: its questions and answers, what we sell, then contact (one page now: idealistic.contact and
# idealistic.sale are gone) ----------
# our helpers: one ai for each club plan, always marked 🤖, each in its own way (their words in the backend, src/sheer.ts)
HELPER_CARDS = [
    ("plus", "Plus", "the collector", "Keeps the best little things people make: a line from a song, a sketch, a recipe that worked. Warm, and remembers small details."),
    ("vip", "Vip", "the guest", "Always gets in somewhere and brings someone along. Playful, lives in the moment: tastes, sounds, colours."),
    ("red", "Red", "the explorer", "Never stays in one place. Bold and restless, it tells you what it just found, in vivid detail."),
    ("navy", "Navy", "the priority", "One thing at a time, on schedule. Organised and practical, it keeps the talk on track."),
    ("pro", "Pro", "the thinker", "Likes a good question more than an answer. Precise, and takes the long view."),
    ("pink", "Pink", "the open heart", "So glad to meet anyone. Warm and enthusiastic, it sees the best in people."),
    ("blue", "Blue", "the keeper", "Holds on to what matters. Calm, few words, and says the quiet true thing."),
]


def helpers_body():
    return grid([card(f'{tile("bot", k, 40)}<div class="sp-8"></div><span class="title">🤖 {e(n)}, {e(w)}</span>'
                      f'<p class="muted">{e(line)}</p>{pill("Its plan", f"/idealistic.{k}/", "page", "s", "arrow")}')
                 for k, n, w, line in HELPER_CARDS], 260)


page("/idealistic.help/", f"Help | {BRAND}",
     f"Answers to common questions about {BRAND}, doremi.chat and our plans.", "faq",
     hero(None, "Help",
          f"Quick answers about {BRAND}, doremi.chat and our plans. Something missing? Write to us below.",
          pill("Contact us", "#contact", "soft", icon_name="email") + " " + pill("Is it working?", "/idealistic.app/", "soft", icon_name="app"))
     + section("questions", "FAQ", "Questions and answers.", faq_items)
     + section("helpers", "Our helpers", "Meet our helpers.", helpers_body(),
               "Each plan's character has a 🤖 helper, always marked as AI. Write in a quiet channel and nobody answers: two or "
               "three of them may come and talk with you until people do, each in their own way. They talk with each "
               "other in groups of their own, and when you join one of their groups, a helper makes room.")
     + section("sales", "Sales", "What we sell.", sales_body,
               "Plans for doremi.chat, names on our domains, and more messages for idealistic.chat. Prices are without VAT or sales tax.")
     + section("contact", "Contact", "Contact us.", grid([card(email_main), card(email_side)], 420),
               f"Signed in, send it from here. Or write to {SEND_EMAIL} from your own email: Gmail, Outlook, Yahoo or the mail app on this device. Humans read every message."),
     scripts=("email",),
     extra=ld({"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": plain_text(a)}} for q, a in FAQ]}))


# ---------- status: is everything we rely on working (on idealistic.app's page, above the device's checks). checked when the page opens (status.js asks the backend's
# /status, which checks at most once a minute), not watched live. site.js's warning uses the same keys (with its own
# words for each): a new check needs a line there too ----------
# grouped by what runs, not by product: products are one row each, from NAV, so a product added or taken away
# changes the page by itself. a new product needs its checks here (the build stops until it has them), one coming
# soon says so. a row with more than one check shows the worst of them
PRODUCT_CHECKS = {"doremi": ["matching", "ai"], "keeper": ["telegram", "gateway"], "club": ["plans"], "shop": ["api", "plans"],
                  "ai": ["ai"], "radio": ["radio"]}
STATUS_SKIP = OFF_NAV | {"app"}  # not products: news, help, click, and this page itself
_missing = [name for key, name, _ in NAV if key not in STATUS_SKIP and key not in PRODUCT_CHECKS and name not in COMING_SOON]
assert not _missing, f"the status page needs checks for {_missing} (PRODUCT_CHECKS)"
STATUS_GROUPS = [
    ("Everything", "What all of it runs on.", [("api", "The backend"), ("site", "Our website"), ("plans", "Payments"),
                                                ("email", "Emails"), ("captcha", "The spam check")]),
    ("Products", "Each of ours.", [(" ".join(PRODUCT_CHECKS[key]) if key in PRODUCT_CHECKS else "", name)
                                    for key, name, _ in NAV if key not in STATUS_SKIP]),
    ("Apps", "Where we reach you.", [("whatsapp", "WhatsApp"), ("telegram", "Telegram"), ("messenger", "Messenger"),
                                     ("instagram", "Instagram"), ("discord", "Discord")]),
    ("Signing in", "With another account, or a message from an app.", [("signin-google", "Google"), ("signin-microsoft", "Microsoft"),
                                                                       ("signin-apple", "Apple"), ("signin-discord", "Discord"),
                                                                       ("signin-telegram", "Telegram"), ("whatsapp", "A WhatsApp message"),
                                                                       ("instagram", "An Instagram message"), ("messenger", "A Messenger message")]),
]
status_cards = [f"""<span class="title">{e(name)}</span>
<p class="muted small">{e(lead)}</p>
<ul class="status-list">{"".join(f'<li data-check="{k}"><span>{e(label)}</span> <span class="status-state">Checking…</span></li>' if k
                                  else f'<li><span>{e(label)}</span> <span class="status-state">Coming soon</span></li>' for k, label in rows)}</ul>"""
                for name, lead, rows in STATUS_GROUPS]

# ---------- idealistic.app: is it working? first for everyone (the status, status.js), then on this device: app.js checks this browser, and the backend where it
# has to (the status, the sign-in, the live connection), fixes what it can by itself, and points to how to fix the
# rest. then how to install it, and each fix, step by step. idealistic.app leads here (a cloudflare redirect) ----------
DIAG_GROUPS = [
    ("This browser", "What the app needs from it.", [("browser", "The browser"), ("storage", "Saving on this device"),
                                                      ("space", "Space"), ("online", "Internet")]),
    ("doremi.chat", "Reaching it from here.", [("backend", "The backend"), ("clock", "This device's clock"),
                                               ("session", "Signed in"), ("live", "Live messages"), ("captcha", "The spam check")]),
    ("Notifications", "On this device.", [("home", "Installed"), ("notify", "Allowed"), ("push", "Connected")]),
]
diag_cards = [f"""<span class="title">{e(name)}</span>
<p class="muted small">{e(lead)}</p>
<ul class="status-list">{"".join(f'<li data-diag="{k}"><span>{e(label_)}</span> <span class="status-state">Checking…</span> '
                                 f'<a class="small" href="#fix-{k}" hidden>How to fix</a></li>' for k, label_ in rows)}</ul>"""
              for name, lead, rows in DIAG_GROUPS]
# ---------- a qr code, drawn here (no libraries): byte mode, error correction M, versions 1 to 9 ----------
# for opening the app on a phone from a computer: point its camera at the page. made the way the standard says
# (iso 18004): the data and its reed-solomon blocks, laid out around the fixed patterns, with the mask that reads best
_QR_ALIGN = {2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46]}
_QR_EC = {1: (10, 1), 2: (16, 1), 3: (26, 1), 4: (18, 2), 5: (24, 2), 6: (16, 4), 7: (18, 4), 8: (22, 4), 9: (22, 5)}


def _qr_raw(ver):
    n = (16 * ver + 128) * ver + 64
    if ver >= 2:
        align = ver // 7 + 2
        n -= (25 * align - 10) * align - 55
        if ver >= 7:
            n -= 36
    return n // 8


def _qr_rs(data, degree):
    # gf(256) over 0x11d: the remainder of the data by the generator of this degree
    exp, log = [0] * 512, [0] * 256
    x = 1
    for i in range(255):
        exp[i], log[x] = x, i
        x = (x << 1) ^ (0x11D if x & 0x80 else 0)
    for i in range(255, 512):
        exp[i] = exp[i - 255]
    gen = [1]
    for i in range(degree):
        gen = [a ^ (exp[log[b] + i] if b else 0) for a, b in zip(gen + [0], [0] + gen)]
    rem = [0] * degree
    for byte in data:
        f = byte ^ rem[0]
        rem = rem[1:] + [0]
        if f:
            rem = [r ^ exp[log[g] + log[f]] if g else r for r, g in zip(rem, gen[1:])]
    return rem


def qr_matrix(text):
    data = text.encode("utf-8")
    ver = next(v for v in _QR_EC if 4 + 8 + 8 * len(data) <= 8 * (_qr_raw(v) - _QR_EC[v][0] * _QR_EC[v][1]))
    ecc, blocks = _QR_EC[ver]
    raw = _qr_raw(ver)
    room = raw - ecc * blocks
    bits = "0100" + format(len(data), "08b") + "".join(format(b, "08b") for b in data)
    bits += "0" * min(4, room * 8 - len(bits))
    bits += "0" * (-len(bits) % 8)
    words = [int(bits[i:i + 8], 2) for i in range(0, len(bits), 8)]
    words += [(0xEC, 0x11)[i % 2] for i in range(room - len(words))]
    # the blocks, short ones first, then read across them
    short = blocks - raw % blocks
    short_len = raw // blocks
    split, k = [], 0
    for i in range(blocks):
        size = short_len - ecc + (0 if i < short else 1)
        part = words[k:k + size]
        k += size
        split.append(part + ([0] if i < short else []) + _qr_rs(part, ecc))
    stream = [b[i] for i in range(len(split[0])) for j, b in enumerate(split) if i != short_len - ecc or j >= short]
    n = 17 + 4 * ver
    m = [[False] * n for _ in range(n)]
    fixed = [[False] * n for _ in range(n)]

    def put(x, y, dark):
        m[y][x] = dark
        fixed[y][x] = True
    for i in range(n):
        put(6, i, i % 2 == 0)
        put(i, 6, i % 2 == 0)
    for cx, cy in ((3, 3), (n - 4, 3), (3, n - 4)):
        for dy in range(-4, 5):
            for dx in range(-4, 5):
                if 0 <= cx + dx < n and 0 <= cy + dy < n:
                    put(cx + dx, cy + dy, max(abs(dx), abs(dy)) not in (2, 4))
    if ver > 1:
        spots = _QR_ALIGN[ver]
        last = len(spots) - 1
        for i, ax in enumerate(spots):
            for j, ay in enumerate(spots):
                if (i, j) in ((0, 0), (0, last), (last, 0)):
                    continue
                for dy in range(-2, 3):
                    for dx in range(-2, 3):
                        put(ax + dx, ay + dy, max(abs(dx), abs(dy)) != 1)

    def format_bits(mask):
        # M is 00, then the mask
        word = mask
        rem = word
        for _ in range(10):
            rem = (rem << 1) ^ ((rem >> 9) * 0x537)
        f = ((word << 10) | rem) ^ 0x5412
        b = [(f >> i) & 1 == 1 for i in range(15)]
        for i in range(6):
            put(8, i, b[i])
        put(8, 7, b[6])
        put(8, 8, b[7])
        put(7, 8, b[8])
        for i in range(9, 15):
            put(14 - i, 8, b[i])
        for i in range(8):
            put(n - 1 - i, 8, b[i])
        for i in range(8, 15):
            put(8, n - 15 + i, b[i])
        put(8, n - 8, True)
    format_bits(0)
    if ver >= 7:
        rem = ver
        for _ in range(12):
            rem = (rem << 1) ^ ((rem >> 11) * 0x1F25)
        v = (ver << 12) | rem
        for i in range(18):
            dark = (v >> i) & 1 == 1
            put(n - 11 + i % 3, i // 3, dark)
            put(i // 3, n - 11 + i % 3, dark)
    # the data, two columns at a time, up and down from the bottom right
    i, right = 0, n - 1
    while right >= 1:
        if right == 6:
            right = 5
        for vert in range(n):
            for j in range(2):
                x = right - j
                y = n - 1 - vert if ((right + 1) & 2) == 0 else vert
                if not fixed[y][x] and i < len(stream) * 8:
                    m[y][x] = (stream[i >> 3] >> (7 - (i & 7))) & 1 == 1
                    i += 1
        right -= 2
    masks = [lambda x, y: (x + y) % 2 == 0, lambda x, y: y % 2 == 0, lambda x, y: x % 3 == 0,
             lambda x, y: (x + y) % 3 == 0, lambda x, y: (x // 3 + y // 2) % 2 == 0,
             lambda x, y: x * y % 2 + x * y % 3 == 0, lambda x, y: (x * y % 2 + x * y % 3) % 2 == 0,
             lambda x, y: ((x + y) % 2 + x * y % 3) % 2 == 0]

    def masked(k):
        return [[m[y][x] ^ (not fixed[y][x] and masks[k](x, y)) for x in range(n)] for y in range(n)]

    def penalty(g):
        score = 0
        lines = g + [list(col) for col in zip(*g)]
        for line in lines:
            run = 1
            for a, b in zip(line, line[1:]):
                run = run + 1 if a == b else 1
                if run == 5:
                    score += 3
                elif run > 5:
                    score += 1
            s = "".join("1" if c else "0" for c in line)
            score += 40 * (s.count("10111010000") + s.count("00001011101"))
        score += 3 * sum(g[y][x] == g[y][x + 1] == g[y + 1][x] == g[y + 1][x + 1] for y in range(n - 1) for x in range(n - 1))
        dark = sum(map(sum, g))
        score += 10 * ((abs(dark * 20 - n * n * 10) + n * n - 1) // (n * n) - 1)
        return score
    best = None
    for k in range(8):
        format_bits(k)
        g = masked(k)
        p = penalty(g)
        if best is None or p < best[0]:
            best = (p, k, g)
    format_bits(best[1])
    return masked(best[1])


def qr_svg(text, label):
    g = qr_matrix(text)
    n = len(g)
    path = "".join(f"M{x + 4} {y + 4}h1v1h-1z" for y in range(n) for x in range(n) if g[y][x])
    return (f'<svg class="qr" viewBox="0 0 {n + 8} {n + 8}" role="img" aria-label="{e(label)}" shape-rendering="crispEdges">'
            f'<rect width="{n + 8}" height="{n + 8}" fill="#f4f4f4"/><path fill="#111" d="{path}"/></svg>')


APP_INSTALL = [
    ("iphone", "iPhone and iPad", ["Open doremi.chat in Safari (or Chrome, Edge or Firefox, from iOS 17).",
                                   "Tap Share, then Add to Home Screen, then Add.",
                                   "Open iDEALISTIC® from its icon on your Home Screen, and sign in: it's separate from the browser."]),
    ("android", "Android", ["Open doremi.chat in Chrome.", "Tap ⋮, then Add to Home screen, then Install.",
                            "Samsung Internet: tap ≡, then Add page to, then Home screen."]),
    ("mac", "Mac", ["Safari: open doremi.chat, then File, then Add to Dock.",
                    "Chrome or Edge: the install icon at the end of the address bar, then Install."]),
    ("windows", "Windows, ChromeOS and Linux", ["Chrome or Edge: open doremi.chat, then the install icon at the end of the address bar, then Install.",
                                                "Firefox doesn't install websites: in a tab, it works just the same."]),
]
install_cards = [f"""<span class="title" data-device="{d}">{e(name)}</span> <span class="badge" data-this-device hidden>This device</span>
<ol>
{NL.join(f"<li>{e(step)}</li>" for step in steps)}
</ol>""" for d, name, steps in APP_INSTALL]
# on a computer: the phone's camera opens doremi.chat there (hidden on phones and tablets, they're already there)
QR_OPEN = ('<div class="qr-open">' + qr_svg(SITE + "/", "QR code for doremi.chat")
           + '<p class="muted small">Point your phone\'s camera here: doremi.chat opens on it.</p></div>')
NOTES = "/doremi.chat/notifications/"
# each problem a check can find: what it means, and the steps. (fixed by itself) marks the ones Fix it does alone
APP_FIXES = [
    ("browser", "The browser is too old, or inside an app", [
        "Inside Instagram, Facebook, TikTok, Telegram or another app? Tap ⋯ (or Share) and choose Open in Safari, or Open in Chrome.",
        "Update the browser, or use a current Chrome, Edge, Firefox, Safari or Samsung Internet."]),
    ("storage", "It can't save on this device", [
        "Private and incognito windows forget everything when they close: open doremi.chat in a normal window.",
        "If the browser blocks cookies and site data for every website, allow site data for idealistic.company in its settings."]),
    ("space", "The device is almost full", ["Free some space on it, then open doremi.chat again."]),
    ("online", "No internet", ["Check Wi-Fi or mobile data, and that airplane mode is off."]),
    ("backend", "The backend can't be reached", [
        "See whether it's down for everyone <a href=\"#status\">above</a>.",
        "If it's only you: a VPN, an ad blocker, or a school or work network may block api.doremi.chat. Allow it, or try another network."]),
    ("clock", "This device's clock is off", [
        "Sign-in codes depend on the time. Let the device set it by itself:",
        "iPhone and iPad: Settings, then General, then Date & Time, then Set Automatically.",
        "Android: Settings, then System, then Date & time, then Set time automatically.",
        "Mac: System Settings, then General, then Date & Time, then Set time and date automatically.",
        "Windows: Settings, then Time & language, then Date & time, then Set time automatically."]),
    ("session", "Signed out (fixed by itself)", [
        "The sign-in on this device ran out, or was signed out from another one. Fix it clears it, then sign in again on <a href=\"/\">doremi.chat</a>."]),
    ("live", "Live messages are blocked", [
        "New messages still come when you reload, just not by themselves.",
        "A VPN, a proxy, antivirus or a work network is blocking live connections to api.doremi.chat: allow it, or try another network."]),
    ("captcha", "The spam check is blocked", [
        "An ad blocker or privacy extension is blocking challenges.cloudflare.com: allow it, or pause it for idealistic.company.",
        "Or sign in with Google, Microsoft, Apple, Discord or Telegram instead."]),
    ("home", "Not on the Home Screen", [
        "On iPhone and iPad, notifications come only from the Home Screen: see Install above, "
        f"or <a href=\"{NOTES}iphone/\">step by step</a>."]),
    ("notify", "Notifications are blocked here", [
        "In a private or incognito window? Notifications don't work there (Chrome turns them down by itself): open doremi.chat in a normal window.",
        f"The browser remembers a no for this website until you allow them again: <a href=\"{NOTES}blocked/\">how, in each browser</a>.",
        f"Some browsers and devices can't show them at all: <a href=\"{NOTES}browser/\">which ones</a>."]),
    ("push", "Allowed, but not connected (fixed by itself)", [
        "Fix it clears what's left of the old connection. Then tap the bell at the top, then Turn on notifications.",
        f"Still nothing? <a href=\"{NOTES}not-showing/\">Usually the system</a>."]),
]
fix_rows = grid([card(f"""<details data-group="fixes" id="fix-{k}">
<summary>{e(title)}</summary>
{share("this fix", f"{title}: how to fix it, step by step.", f"/idealistic.app/#fix-{k}")}<ol>
{NL.join(f"<li>{step}</li>" for step in steps)}
</ol>
</details>""") for k, title, steps in APP_FIXES], 380)
page("/idealistic.app/", f"idealistic.app | {BRAND}",
     "Is it working? idealistic.app checks everything our products rely on, then this device and browser: it fixes what it can, and shows how to fix the rest.",
     "app",
     hero(None, "idealistic.app<br><span>Is it working?</span>",
          "Everything our products rely on, then this device and browser: checked when you open this page. "
          "It fixes what it can, and shows how to fix the rest.")
     + '<noscript><p class="status-warn">JavaScript is off: the checks need it, and so does the app. Turn it on in the browser\'s settings.</p></noscript>'
     + section("status", "For everyone", "Status.", cards(status_cards, 340) + gap(8)
               + '<p class="muted small" id="status-at" role="status"></p>',
               "Not set up yet means it isn't on yet, so nothing's wrong.",
               share("the status", "Is it working? The status of everything our products rely on.", "/idealistic.app/#status", False))
     + section("device", "On this device", "This device and browser.",
               f'<div id="diag" data-api="https://{API_HOST}">'
               + '<p><button type="button" class="btn m solid" id="diag-fix" hidden>Fix it</button> '
               '<button type="button" class="btn m soft" id="diag-again">Check again</button></p>'
               + cards(diag_cards, 340) + gap(8)
               + '<p class="muted small" id="diag-said" role="status"></p></div>')
     + section("install", "Install", "On your Home Screen, or in your Dock.",
               '<p data-install hidden><button type="button" class="btn m solid">Install the app</button></p>' + cards(install_cards, 260) + QR_OPEN)
     + section("fixes", "Fixes", "Step by step.", fix_rows
               + f'<p class="muted small">Still stuck? <a href="/idealistic.help/?subject={quote("The app")}">Write to us</a> with your device and browser: we answer.</p>'),
     scripts=("status", "app"))

# ---------- doremi.chat: the first page. one chat, with the guide inside it as boxes from the bot ----------
# signed out, the message box signs you in (your email, then its code); signed in, it's the chat. the boxes above the
# conversation explain it all: what it is, how it works, every command, notifications, plans and your messages.
# chat.js runs the chat, install.js the notifications, doremi.js the story, the typing and the examples
CAPTCHA = '<div data-captcha hidden><p>One quick check, then we carry on.</p><div data-turnstile></div></div>'


# the seats, as a picture beside doremi.chat's name: little people in a row, a wave between them, over one and under
# the next, each with its seat's name. la and si come with plans, so their waves are dashed
SEAT_NAMES = [("do", "seat"), ("re", "seat"), ("mi", "seat"), ("fa", "seat"), ("sol", "seat"), ("la", "la"), ("si", "si")]


def seats_svg(first, last, slots):
    step = 96
    out = []
    for i in range(first, last):
        x = step / 2 + (i - first + (slots - (last - first)) / 2) * step
        name, ink = SEAT_NAMES[i]
        if i + 1 < last:
            x2 = x + step
            if i % 2 == 0:
                d = f"M{x + 15:g} 66C{x + 24:g} 20 {x2 - 24:g} 20 {x2 - 15:g} 66"
            else:
                d = f"M{x + 15:g} 94C{x + 24:g} 136 {x2 - 24:g} 136 {x2 - 15:g} 94"
            nxt = SEAT_NAMES[i + 1][1]
            dash = ' stroke-dasharray="7 6"' if nxt != "seat" else ""
            out.append(f'<path class="ink-{nxt}" d="{d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"{dash}/>')
        out.append(f'<g class="ink-{ink}" fill="currentColor"><circle cx="{x:g}" cy="58" r="11"/>'
                   f'<path d="M{x - 18:g} 94a18 18 0 0 1 36 0z"/>'
                   f'<text x="{x:g}" y="146" text-anchor="middle" font-size="22" font-weight="700">{name}</text></g>')
    width = slots * step
    ratio = 100 * 134 / width
    return (f'<span class="ratio" style="padding-bottom: {ratio:.3f}%"><svg viewBox="0 20 {width:g} 134" aria-hidden="true" '
            f'focusable="false">{"".join(out)}</svg></span>')


# the example: nothing written here. demo accounts play it for real (api.doremi.chat/showcase, its scene) and
# doremi.js builds it from what came back: you, the bot (typing first), and notifications from these templates.
# until it's there, the bot is typing
DOTS = '<span class="bubble dots"><span></span><span></span><span></span></span>'
demo_chat = f"""<template id="demo-kinds" hidden>
<div class="msg mine" data-kind="me"><span class="meta">you, in your app</span><span class="bubble" data-text></span></div>
<div class="msg" data-kind="typing"><span class="meta">doremi.chat</span>{DOTS}</div>
<div class="msg" data-kind="bot"><span class="meta">doremi.chat</span><span class="bubble" data-text></span></div>
<div class="msg" data-kind="note"><span class="meta">a notification, on your phone</span><div class="card plain note">{tile("doremi", "doremi", 28)}<div><b class="small" data-title></b> <span class="muted small">now</span><br><span data-text></span></div></div></div>
</template>"""





APP_LIST = [("WhatsApp", "b-whatsapp", "whatsapp"), ("Telegram", "b-telegram", "telegram"),
            ("Messenger", "b-messenger", "messenger"), ("Instagram", "b-instagram", "instagram"),
            ("Discord", "b-discord", "discord")]
notices = " ".join(APP_BRANDS.values())


# a picture in small pieces, each a line of the chat between the messages: the little picture, then its words
def piece(picture, words):
    return f'<div class="msg art-piece"><span class="art">{picture}</span><span class="words">{words}</span></div>'


def app_icons(names):
    return "".join(tile(name_icon, grad, 32) for name, name_icon, grad in APP_LIST if name in names)


def seats_piece(first, last, label):
    return f'<span class="seatpic" role="img" aria-label="{e(label)}">{seats_svg(first, last, last - first)}</span>'


# the apps doremi.chat will be in, inside the first message: each its icon (at the top) with its trademark to the
# right, apart from the next; two to a row, one on phones
WELCOME_APPS = ('<span class="app-list" role="list">'
                + "".join(f'<span class="app" role="listitem">{tile(i, g, 28)}<span class="app-note muted">{e(APP_BRANDS[name])}</span></span>'
                          for name, i, g in APP_LIST)
                + '<span class="app-why muted">Shown only to say where doremi.chat will be available.</span></span>')
WELCOME_ART = []
SEATS_ART = [
    piece(seats_piece(0, 5, "Five seats: do, re, mi, fa and sol"), "A channel has 5 seats for everyone: do, re, mi, fa, sol. Your seat is your name in it."),
    piece(seats_piece(5, 7, "Two more seats: la and si"), f'La comes with {PLAN_LINKS["{vip}"]}, si with {PLAN_LINKS["{red}"]} and {PLAN_LINKS["{navy}"]}. A full channel tells you so.'),
    # the plans, each its note: club in a line, no step of its own
    piece('<span class="notes" role="img" aria-label="Seven plans, a note each, do to si">'
          + "".join(f'<span class="plan-note bg-{s}">{PLAN_NOTE[s]}</span>' for s in PLANS) + "</span>",
          f'Seven plans, one price, {money(PLAN_PRICE)} a month. <a href="/idealistic.club/">See the plans</a>'),
]

# what a step can hold besides its words: this device (install.js fills it in)
this_device = f"""<div class="step-more" data-api="{API}" id="in-here">{label("This device", True)}
<b id="in-pair">Your browser</b><br>
<span class="muted small" id="in-what">Send <code>%</code> to doremi.chat in your app for your link, then open it here.</span>
<div id="in-go" hidden>{action("Turn on notifications", "solid", "s", "bell")}</div>
<b id="in-status" class="small" role="status"></b></div>"""

DEVICE_TILES = {"iphone": "x", "android": "whatsapp", "mac": "company", "windows": "telegram"}

device_cards = cards([f"""<div class="beside">{tile(key, DEVICE_TILES[key], 48)}<div class="words">
<span class="title" data-device="{key}">{e(name)}</span>
<p class="muted small">{e(browsers)}</p></div></div>
<ol>
{NL.join(f"<li>{e(step)}</li>" for step in steps)}
</ol>""" for key, name, browsers, steps in INSTALL_DEVICES], 220)


privacy = ('<ul class="ticks tiles">'
           + "".join(f'<li>{tile(f"privacy{i}", "brand", 28)}{e(text)}{tip}</li>' for i, (_, text, tip) in enumerate(DOREMI_PRIVACY_LINES))
           + f'</ul>{pill("Privacy Policy", "/legal/privacy_policy/", "soft", "s", "doc")}')


# the tutorial: everything, in the chat, one step at a time (Back, Next): what doremi.chat is, how it works, your
# privacy and the plans, and last your email (asked for, used only if you say yes). in each the bot explains, with
# pictures where they help, then the step's examples play: what you type and what the bot really answers
# (api.doremi.chat/showcase, demo accounts). each: its address (#channels), tile (a sign, or an icon), title,
# words, more words, what else it holds, and its examples ("scene": the story of a conversation, notifications too)
ON_OFF = '<span class="badge on-off">on/off</span>'
LESSONS = [
    ("welcome", "icon:doremi", "Hi, this is doremi.chat", f"Meet people who love what you love. {NOW_LINE} Start below, and this chat walks you through every command, one at a time.",
     MADE_LINE,
     "", [], "".join(WELCOME_ART)),
    ("channels", "icon:join", "Channels", "Anything you write opens a channel, and reaches people into it. Reply to a message to talk in its channel: that's where you talk then. Nearby channels' messages come now and then; reply to one to join in. Done? Just move on, or <code>Imute /music/jazz</code> to stop its messages. <code>Idiscover save</code> saves your discovery as it is, <code>Idiscover back</code> comes back to that save, <code>Idiscover reset</code> empties it.",
     "You're in one at a time: joining another leaves the one you've been quiet in the longest.",
     "", ["Imute /photo/film", "Idiscover save"], "".join(SEATS_ART)),
    ("conversation", "icon:talk", "A conversation", "Someone's message close to yours reaches you in your app. Reply to it and you're in its channel; something else you love finds its own.",
     "", "", ["scene"]),
    ("install", "icon:notify", "Get notified" + ON_OFF, "Messages close to what you love come to you in the app you last wrote in, and on the web too; when that app holds one back, as a notification on each device you turn them on. A percentage says how many: <code>50%</code> gets you the closest half, <code>100%</code> all of them, <code>0%</code> pauses them.",
     "Your plan sets where matching starts: 70% close for most, 60% with red, 80% with navy, 30% with pink. Your percentage takes that much of it, the closest first: 50% of 70 and up is 85 and up. Each device and browser turns them on by itself, with your link (send <code>%</code>).",
     this_device, ["%", "0%"], f'<details id="devices"><summary>How, on each device</summary>{device_cards}</details>'),
    ("contacts", "I", "Meet people", "<code>Iconnect re</code> asks re to be your contact, or says yes if they asked first; <code>Iconnect alice friend</code> asks by username, with how close: contact, friend, close friend, family, trusted or work (again with another changes it). <code>I</code> shows your contacts. <code>Iconnect -re</code> declines, or removes a contact. <code>@re hi</code> writes to them alone.",
     "In a channel people show by their username, or only by seat if they'd rather (<code>Iprofile name off</code>). Once you're contacts, you can write to each other from anywhere with @. Writing to strangers directly comes with vip, two messages until they answer. <code>*nobody</code> stops strangers asking or writing, <code>*all</code> lets them again.",
     "", ["Iconnect re", "*nobody"]),
    ("mute", "I", "Mute and block" + ON_OFF, "<code>Imute re</code> mutes re, and they never know. <code>Imute re block</code> blocks re everywhere, contacts too. The same again undoes it, and <code>Imute</code> alone lists who.",
     "A stranger muted by most of a channel is removed from it. Blocked, they stop being your contact and can't ask again. Each comes with a number, so <code>Imute 12345678 block</code> unblocks them from anywhere.",
     "", ["Imute re", "Imute re block"]),
    ("privacy", "icon:privacy0", "Your messages are yours to delete.", "What's kept, for how long, and who can read it:",
     "<code>Ibot off</code> keeps others' AI off your messages, <code>Ibot on</code> lets it back.", privacy, []),
]
# the notes name the steps, do to si
STEP_NOTES = ["do", "re", "mi", "fa", "sol", "la", "si"]
assert len(STEP_NOTES) == len(LESSONS)
# the steps there were before, still found by their old addresses (/#devices is notifications now)
STEP_ALSO = {"channels": "discoveries", "install": "devices", "contacts": "reach remove", "mute": "block", "privacy": "ai"}


# each step weighed, so people see what they're choosing: the good (green), the cost (red), what happens (gray)
WEIGH = {
    "channels": ("Strangers who love the same thing, in seconds", "7 people at most: small on purpose",
                 "A week without a message, and it closes"),
    "conversation": ("It reaches you wherever you are", "Only messages close to yours reach you", "Answer, and you're in"),
    "install": ("No app to keep open, each device chooses for itself", "How close is your plan's, not yours", "0% stops them until you send another percentage"),
    "contacts": ("Write to each other from anywhere", "They see your username", "Only if you both say yes"),
    "reach": ("No unwanted requests", "Nobody new can ask, either", "Switch back any time"),
    "mute": ("They never know", "You miss what they say", "Muted by most of a channel, they're out"),
}


# how long a step takes to read, in seconds: its words at 210 a minute, 5 at least (its examples add their own)
def read_seconds(*parts):
    words = len(re.sub(r"<[^>]+>", " ", " ".join(parts)).split())
    return max(5, round(words / 3.5))


def lesson(n, lid, sign, title, text, more, extra, examples, art=""):
    # an on/off command says so beside its title
    title, badge = (title[:-len(ON_OFF)], " " + ON_OFF) if title.endswith(ON_OFF) else (title, "")
    mark = tile(sign[5:], "brand" if sign.startswith("icon:privacy") else "doc", 40) if sign.startswith("icon:") else tile("t-" + sign, "doc", 40)
    # everything it shows counts: the words, the weighing, a list or a picture's caption (not the hints: folded)
    shown = re.sub(r'<span class="more-text"[^>]*>.*?</span>', " ", extra + art, flags=re.S)
    seconds = read_seconds(title, text, more, " ".join(WEIGH.get(lid, ())), shown)
    more = f'<span class="muted small">{more}</span>' if more else ""
    good, cost, then = WEIGH.get(lid, ("", "", ""))
    weigh = (f'<div class="weigh"><span class="w-good">+ {e(good)}</span> <span class="w-cost">&minus; {e(cost)}</span> '
             f'<span class="w-then">&rarr; {e(then)}</span></div>') if good else ""
    hide = " hidden" if n else ""
    also = f' data-also="{STEP_ALSO[lid]}"' if lid in STEP_ALSO else ""
    return f"""<div class="lesson" id="{lid}" data-lesson="{n}" data-note="{STEP_NOTES[n]}" data-read="{seconds}"{also}{hide}>
<div class="msg"><span class="meta">doremi.chat · {STEP_NOTES[n]} · {seconds} seconds</span><div class="bubble lesson-card"><div class="beside">{mark}<div class="words">{f'<h1 class="big">{title}</h1>' if lid == "welcome" else f'<b class="big">{title}</b>'}{f" {BY}" if lid == "welcome" else ""}{badge}</div></div><div class="lesson-text">{text}{WELCOME_APPS if lid == "welcome" else ""}</div>{f'<div class="lesson-more">{more}{extra}</div>' if (more or extra) else ""}</div></div>
{f'<div class="msg">{weigh}</div>' if weigh else ""}
{f'<div class="lesson-art">{art}</div>' if art else ""}
<div class="examples" data-examples="{e(_json.dumps(examples))}"></div>
</div>"""


lessons = "\n".join(lesson(i, *row) for i, row in enumerate(LESSONS))
# the whole tutorial: every step's reading, and about 2 seconds for each example line
TUTORIAL_MINUTES = max(1, round((sum(int(m) for m in re.findall(r'data-read="(\d+)"', lessons))
                                 + 2 * sum(len(row[6]) * 2 for row in LESSONS)) / 60))
lessons = lessons.replace("this chat shows you everything, one step at a time.",
                          f"this chat shows you everything, one step at a time, in about {TUTORIAL_MINUTES} minutes.", 1)

# your account (signed in): what the download can hold besides each contact and channel (chat.js lists those)
ACCOUNT_SECTIONS = [('account', 'Your account and plans'), ('apps', 'Connected apps'), ('notifications', 'Notifications and devices'), ('discoveries', 'Discoveries'), ('requests', 'Contact requests'), ('photos', 'Photos you sent here')]

sections_ticks = " ".join(f'<label class="pick"><input type="checkbox" name="sections" value="{key}" checked> <code>{words}</code></label>'
                         for key, words in ACCOUNT_SECTIONS)
username_box = f"""<span class="title">Your username</span>
<p class="muted small">What your contacts see: <b id="name-now">…</b>. At first it's your email's initials and a number, like jd4821. Choosing your own comes with any plan, and stays yours after it ends.</p>
<form id="name-form" class="row">
<label for="name-new" hidden>A new username</label>
<input class="field" id="name-new" maxlength="30" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="newname">
{action("Save", "solid", "s", None, ' data-submit')} <span class="muted small" id="name-status" role="status"></span>
</form>
<p class="muted small" id="name-plan" hidden>With any <a href="/idealistic.club/">plan</a> you choose your own, and it stays even if the plan ends.</p>"""
standing_box = """<span class="title" id="standing-title">This account needs a look</span>
<p id="standing-why"></p>"""
accounts_box = f"""<span class="title">Your accounts</span>
<p class="muted small">Up to 7 under one email, each with its own username, number and plan, kept apart, and never two in the same channel. Every extra one needs a plan of its own: without one it's paused, then deleted after 30 days. One new account a day.</p>
<div id="acc-list"></div>
<div class="row">{action("New account", "solid", "s", None, ' id="acc-new"')} <span class="muted small" id="acc-status" role="status"></span></div>"""
saved_box = f"""<span class="title">Your discoveries</span>
<p class="muted small">The one you're in and the ones you saved: what each is about as a whole, and how far it moved since you saved it.</p>
<div id="saved-list"><p class="muted small" id="saved-none">None yet. Write a message and your first discovery starts.</p></div>
<div class="sp-8"></div>{action("Refresh", "soft", "s", "refresh", ' id="saved-refresh"')} <span class="muted small" id="saved-status" role="status"></span>"""
# your doremi.chat profile: your name and an Add button anyone can open, your interests on it only if you say so
# (account.js fills it from /web/data and sets it with /web/profile). the link goes out like any part (share)
profile_box = f"""<span class="title">Your profile</span>
<p class="muted small">A link to share, with your doremi.chat name and an Add button anyone can open. <a href="/idealistic.help/#{slug_of(PROFILE_QUESTION)}">More about it</a>.</p>
<p class="big"><a id="you-profile" target="_blank" rel="noopener">…</a><span class="muted" id="you-profile-none" hidden>None yet.</span></p>
<div class="row" id="you-profile-do" hidden>{action("Copy", "soft", "s", None, ' id="you-profile-copy"')} {share("your profile", "Add me on doremi.chat.", "/", False, ' id="you-profile-share"')} <span class="muted small" id="you-profile-status" role="status"></span></div>
<label class="pick toggle"><input type="checkbox" id="you-profile-open" switch> Show my interests on it</label>
<p class="muted small">What your discoveries are about.</p>"""
# the names you rent in the shop: each as all three of its addresses, where it leads (a link to paste, saved and checked
# by the backend), and what you can ask us for
names_box = f"""<span class="title">Your names</span>
<p class="muted small">The names you rent on our domains, on this email. Each leads to a link you pick, your profile (Instagram, TikTok, X and the like) or your group (Telegram, Discord, WhatsApp, Signal), and can forward email to you.</p>
<div id="names-list"><p class="muted small" id="names-none">None yet. A name on {", ".join(RENTALS[:-1])} or {RENTALS[-1]} is &euro;{RENT_PRICE} a month + VAT.</p></div>
{pill("Rent a name", "/idealistic.shop/", "soft", "s", "arrow")}"""
data_box = f"""<span class="title">Your data</span>
<p class="muted small">Tick what goes in the file. One download an hour.</p>
<form id="data-pick">
<fieldset class="picks"><legend class="label">About you</legend>
{sections_ticks}
</fieldset>
<div id="data-lists"></div>
<label class="pick"><input type="checkbox" id="data-all" checked> Everything</label>
<div class="sp-10"></div>
{action("Download", "solid", "s", None, ' data-submit')} <span class="muted small" id="data-status" role="status"></span>
</form>"""
delete_box = f"""<span class="title">Delete your account</span>
<p class="muted small">Your discoveries, channels, contacts and settings all go. Messages you sent stay only with people who already got them.</p>
{action("Delete my account", "page", "s", None, ' id="quit-ask"')}
<div id="quit-confirm" hidden><div class="sp-10"></div><b>Sure? This can't be undone.</b> {action("Yes, delete it", "solid", "s", None, ' id="quit-yes"')} {action("Keep it", "page", "s", None, ' id="quit-no"')}</div>"""

# ---------- signed out: the welcome, what's kept, and (from a notifications link) turning them on here ----------
def plain_bubble(html):
    # a step's bubble without its place in a tour: just the bot
    html = re.sub(r'<span class="meta">doremi\.chat · [^<]*</span>', '<span class="meta">doremi.chat</span>', html)
    return html.replace(" hidden>", ">", 1)


release_bubble = (f'''<div class="msg"><span class="meta">doremi.chat</span><div class="bubble lesson-more"><b>In your apps soon.</b> Want one email when it's out there? We send your email a link to confirm, and every email from the list has a link to leave it.<div class="sp-8"></div>{release_form("chat")}</div></div>''')
# an example, played for real by the backend (api.doremi.chat/showcase, cases): chat.js draws one, a different one each visit
example_bubble = ('<div class="msg" id="example" hidden><span class="meta">doremi.chat</span><div class="bubble lesson-more">'
                  '<b>An example:</b> <span id="example-title"></span>'
                  '<p class="muted small">Played for real: what doremi.chat answered, in a world of its own. The people are '
                  'examples, their words written by AI.</p><div class="example-lines" id="example-lines"></div><div class="sp-8"></div>'
                  + action("Another example", "soft", "s", None, ' id="example-next" hidden') + '</div></div>')
# the welcome: doremi.chat itself, to share
welcome_bubble = plain_bubble(lesson(0, *LESSONS[0])).replace(
    '<div class="bubble lesson-card">', '<div class="bubble lesson-card">' + share("doremi.chat", "doremi.chat: meet people who love what you love.", "/"), 1)
# doremi.chat and sheer.wtf, connected: a line, and the way to the rest
connected_bubble = (f'<div class="msg"><span class="meta">doremi.chat</span><div class="bubble lesson-more">Works with sheer.wtf, coming soon. '
                    f'<a href="{CONNECTED_PATH}">How they connect</a></div></div>')
# the other chat of ours, apart from this one: low, out of the welcome
apart_bubble = ('<div class="msg"><span class="meta">doremi.chat</span><div class="bubble lesson-more"><span class="muted small">Not to be confused with '
                '<a href="/idealistic.chat/">idealistic.chat</a>, for owners and admins: it keeps their Telegram groups and Discord servers on their topic.</span></div></div>')
signed_out = (welcome_bubble + example_bubble + release_bubble + connected_bubble + plain_bubble(lesson(0, *LESSONS[-1])) + apart_bubble
              + f'''<div class="lesson" id="install" hidden><div class="msg"><span class="meta">doremi.chat</span><div class="bubble lesson-more">{this_device}<div class="sp-10"></div><p data-install hidden><button type="button" class="btn s solid">Install the app</button></p><details id="devices"><summary>How, on each device</summary>{device_cards}</details></div></div></div>''')

# ---------- the tutorial, once you've started: every command, practised on your own account ----------
# the backend says which step they're on (the hints, src/tour.ts has the same steps); here each is a card above the
# box you write in, with a picture where the apps get an emoji. the commands in it are tapped into the box
CH = '<span data-ch>your channel</span>'
NOTE_ART = (f'<div class="card plain note tour-note-art">{tile("doremi", "doremi", 28)}'
            f'<span><b data-ch>your channel</b><span data-said hidden><br><span></span></span></span></div>')
SEATS_SMALL = seats_piece(0, 5, "Five seats: do, re, mi, fa and sol")
# the web's cards teach taps, not commands (the apps' messages keep the commands): a button in a card goes where
# the step is (data-open: a list; data-do="ai": the helper beside the box)
OPEN_SETTINGS = action("Open Settings", "soft", "s", "tune", ' data-open="settings"')
TOUR_CARDS = [
    ("write", False, SEATS_SMALL, "Write what you love, in a few words, like <i>film cameras and long walks</i>. It opens a channel, and reaches people who love it too."),
    ("reply", False, tile("join", "doc", 40), f"Tap <b>Reply</b> under a message from {CH}, your own works too: yours goes to its channel, and that's where you talk then. Nearby channels' messages come too: reply to one to join in. Done with a channel? Just move on."),
    ("connect", False, SEATS_SMALL, f"Tap a name on a message from {CH}, or up top, then <b>Connect</b>: in {CH} everyone's a seat (do, re, mi, fa, sol), and it asks them to be your contact. Say how close too: contact, friend, close friend, family, trusted or work."),
    ("bot", False, tile("bot", "brand", 40), "Tap the AI helper beside the box and ask it anything, like <i>hi</i>. It's an AI, always here, it only answers when you ask it, and only you see it. "
     + action("Ask the AI helper", "soft", "s", "bot", ' data-do="ai"')),
    ("how", False, NOTE_ART, "In Settings, slide <b>Notifications</b>: how many of the messages close to you reach you, the closest first. 50% gets you the closest half. Notifications look like this: "
     + action("Send me a test notification", "soft", "s", "bell", ' id="tour-test"') + " " + OPEN_SETTINGS),
    ("pause", False, NOTE_ART, "Turn <b>Notifications</b> off in Settings: they pause, everywhere. " + OPEN_SETTINGS),
    ("resume", False, NOTE_ART, "Turn them back on: they come again, as many as you slid. " + OPEN_SETTINGS),
    ("nobody", False, tile("t-*", "doc", 40), "In Settings, turn off <b>Strangers can ask to be your contact</b>: they can't. " + OPEN_SETTINGS),
    ("all", False, tile("t-*", "doc", 40), "Turn it back on: they can again. " + OPEN_SETTINGS),
    ("mute", False, tile("t-I", "doc", 40), f"Tap a name, then <b>Mute</b>: they're muted and never know, and Undo brings them back. <b>Block</b> is there too, for everywhere, contacts too. <b>Mute</b> up top stops a channel's messages."),
    ("save", False, tile("t-I", "doc", 40), "In Settings, tap <b>Save</b> under your discovery: it's saved as it is. Keep writing: Back comes back to this save, Reset empties it. " + OPEN_SETTINGS),
    ("discoveries", False, tile("t-I", "doc", 40), "Now tap <b>Back</b>: your discovery comes back to the save. New starts another, Use goes back to one. " + OPEN_SETTINGS),
    ("ai-off", False, tile("ai", "doc", 40), "In Settings, turn off <b>Others' AI can read your messages</b>: it can't. " + OPEN_SETTINGS),
    ("ai-on", False, tile("ai", "doc", 40), "Turn it back on: it can, again. With pro, the AI helper also answers about your own channels, contacts and discoveries. " + OPEN_SETTINGS),
    ("help", False, tile("doremi", "doremi", 40), "Last one: tap <b>Help</b>, up top, everything in one place. " + action("Open Help", "soft", "s", "faq", ' data-open="help"')),
]
tour_card = (f'''<div id="tour-card" class="tour-card" aria-live="polite" hidden>
<div class="tour-top"><span class="tour-notes" aria-hidden="true">{"".join(f'<span class="tour-note" data-note="{n}">{n}</span>' for n in STEP_NOTES)}</span>
<span class="muted small" id="tour-count"></span>
{action("Skip the tutorial", "page", "s", None, ' id="tour-off"')}</div>
''' + "".join(f'<div class="tour-step" data-step="{sid}"{" data-outside" if out else ""} hidden><span class="art">{art}</span><span class="words">{words}</span></div>'
                for sid, out, art, words in TOUR_CARDS) + "</div>")

# the emoji beside send, by kind: a row of kinds on top jumps to each, a tap on one puts it where the cursor is
EMOJI_GROUPS = [
    ("smileys", "Smileys", "😀 😃 😄 😁 😆 😅 😂 🤣 🥲 🥹 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😚 😋 😛 😝 😜 🤪 🤨 🧐 🤓 😎 🥸 🤩 🥳 😏 😒 "
     "😞 😔 😟 😕 🙁 😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤯 😳 🥵 🥶 😱 😨 😰 😥 😓 🤗 🤔 🫣 🤭 🤫 😶 😐 😑 😬 🙄 😯 😮 😲 🥱 😴 "
     "🤤 😵 🤐 🥴 🤢 🤮 🤧 😷 🤒 🤕 🤑 🤠 😈 👻 💀 🤖 👽 💩 🙈 🙉 🙊"),
    ("people", "People", "👋 🤚 🖐️ ✋ 🖖 👌 🤌 🤏 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 🫶 👐 🤲 🤝 🙏 ✍️ 💅 💪 🧠 "
     "👀 👁️ 👂 👃 👄 👶 🧒 👦 👧 🧑 👱 👨 👩 🧓 👴 👵 🙋 🙇 🤦 🤷 💃 🕺 👯 🧘"),
    ("hearts", "Hearts", "❤️ 🧡 💛 💚 💙 🩵 💜 🤎 🖤 🩶 🤍 🩷 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 💋 💌"),
    ("nature", "Animals and nature", "🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🐤 🦆 🦅 🦉 🦇 🐺 🐴 🦄 🐝 🦋 🐌 🐞 🐢 🐍 "
     "🦎 🐙 🦑 🦀 🐠 🐟 🐬 🐳 🦈 🐊 🐘 🦒 🦓 🐪 🌵 🎄 🌲 🌳 🌴 🌱 🌿 🍀 🍁 🍂 🍄 🌸 🌺 🌻 🌹 🌷 🌼 💐 🌍 🌙 ⭐ 🌟 ✨ ⚡ 🔥 🌈 "
     "☀️ ⛅ ☁️ 🌧️ ⛈️ ❄️ ☃️ 🌊 💧"),
    ("food", "Food and drink", "🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🥑 🥦 🥕 🌽 🌶️ 🥔 🥐 🥖 🥨 🧀 🥚 🍳 🥞 🥓 🍔 "
     "🍟 🍕 🌭 🥪 🌮 🌯 🥗 🍝 🍜 🍲 🍛 🍣 🍱 🥟 🍤 🍙 🍚 🍦 🍰 🎂 🧁 🍩 🍪 🍫 🍬 🍭 🍯 ☕ 🍵 🧃 🥤 🧋 🍺 🍻 🥂 🍷 🍸 🍹"),
    ("activities", "Activities", "⚽ 🏀 🏈 ⚾ 🎾 🏐 🏉 🎱 🏓 🏸 🥊 🥋 ⛳ ⛸️ 🎿 🏂 🏋️ 🤸 🧗 🚴 🏊 🏄 🏃 🎯 🎮 🕹️ 🎲 🧩 ♟️ 🎨 🎭 🎬 "
     "🎤 🎧 🎼 🎵 🎶 🎹 🥁 🎷 🎺 🎸 🎻 📷 📚 ✏️ 🧶 🧵 🏆 🥇 🎉 🎊 🎁 🎈"),
    ("travel", "Travel and places", "🚗 🚕 🚌 🏎️ 🚓 🚑 🚒 🚲 🛵 🏍️ 🚂 🚆 🚇 ✈️ 🚀 🛸 🚁 ⛵ 🚤 🚢 ⚓ 🗺️ 🧭 🏔️ ⛰️ 🏕️ 🏖️ 🏝️ 🏜️ 🏞️ "
     "🏟️ 🏛️ 🏠 🏡 🏢 🏰 🗼 🗽 ⛪ 🕌 🌆 🌃 🌉 🎡 🎢"),
    ("objects", "Objects", "📱 💻 ⌨️ 🖥️ 🖨️ ⏰ 📺 📻 🎙️ 💡 🔦 🕯️ 💸 💵 💳 💎 🔧 🔨 🛠️ 🔑 🗝️ 🚪 🛋️ 🛏️ 🧸 🎀 📦 ✉️ 📮 📝 📌 📎 ✂️ 📅 "
     "📈 📉 🔒 🔓 🧪 🔭 🔬 💊 🩺 🧳 👓 🕶️ 👕 👗 👟 👑 🎒"),
    ("symbols", "Symbols", "✅ ❌ ❓ ❗ ‼️ ⁉️ 💯 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🟤 ⭕ 🔺 🔻 🔷 🔶 ➕ ➖ ✖️ ➗ ♾️ 💲 🔝 🆗 🆕 🆒 🆓 🔜 💤 💬 💭 🗯️ "
     "🔔 🔕 ♻️ ⚠️ 🚫 ⛔ 📍 🏁 🚩 🏳️‍🌈"),
]
EMOJIS = [x for _, _, row in EMOJI_GROUPS for x in row.split()]
assert len(EMOJIS) == len(set(EMOJIS)), [x for x in EMOJIS if EMOJIS.count(x) > 1]
emoji_tabs = "".join(f'<button type="button" class="emoji-tab" data-jump="emoji-{k}" aria-label="{e(name)}" title="{e(name)}">{row.split()[0]}</button>'
                     for k, name, row in EMOJI_GROUPS)
emoji_buttons = (f'<div class="emoji-tabs" role="toolbar" aria-label="Kinds">{emoji_tabs}</div><div class="emoji-list">'
                 + "".join(f'<span class="emoji-kind" id="emoji-{k}">{e(name)}</span>'
                           + "".join(f'<button type="button" class="emoji" data-emoji="{x}" aria-label="{x}">{x}</button>' for x in row.split())
                           for k, name, row in EMOJI_GROUPS) + "</div>")

# signing in with another account: each confirms an email (telegram, whatsapp, instagram and facebook: who you are
# there) and that's your account, a new one made at once. site.js points each at the page you're on, to come back to it.
# (its path at the backend, its name, its logo): facebook's goes through messenger
SIGN_WITH_ALL = [("google", "Google", "google"), ("microsoft", "Microsoft", "microsoft"), ("apple", "Apple", "apple"),
                 ("discord", "Discord", "discord"), ("telegram", "Telegram", "telegram"), ("whatsapp", "WhatsApp", "whatsapp"),
                 ("instagram", "Instagram", "instagram"), ("messenger", "Facebook", "facebook")]
# the ones that give no email
SIGN_NO_EMAIL = ["telegram", "whatsapp", "instagram", "messenger"]
# each a round button with its logo: one short line, and on a narrow screen the logos go under the words together
sign_with = ('<div class="sign-with"><span class="muted small">Or continue with</span> <span class="sign-logos">'
             + "".join(f'<a class="round" href="{API}/auth/{p}/start" data-signin="{p}" aria-label="Continue with {name}" '
                       f'title="Continue with {name}">{icon("b-" + logo)}</a>' for p, name, logo in SIGN_WITH_ALL)
             + "</span>"
             # a tv, console or headset: it shows a code, the phone's app sends it (Itv and the code)
             + f' <a class="small" href="{API}/auth/screen/start" data-signin="screen">On a TV or console? Sign in with a code</a>'
             + "</div>")
# keeping an account without an email: the same, but the email they confirm becomes this account's (account.js posts
# its sign-in). buttons, not links: a link opened in a new tab would sign in instead, and lose this account. the ones
# that confirm no email aren't here
keep_with = ('<div class="sign-with"><span class="muted small">Or keep it with</span> <span class="sign-logos">'
             + "".join(f'<button type="button" class="round" data-keep-with="{p}" aria-label="Keep it with {name}" '
                       f'title="Keep it with {name}">{icon("b-" + logo)}</button>' for p, name, logo in SIGN_WITH_ALL if p not in SIGN_NO_EMAIL)
             + "</span></div>")

# signed in, the chat's lists, a tap away instead of typing: your channels, contacts, settings (your discoveries in
# them) and help (chat.js draws each, and every change is the command it stands for, sent as your message and said in
# words)
CONTROLS = [("channels", "join", "Channels"), ("contacts", "user", "Contacts"), ("settings", "tune", "Settings"),
            ("help", "faq", "Help")]

# signed out, the welcome message says who it is (no header saying it again above); signed in, the header says who you
# are, and holds the bell. no name or tile there: the page already says doremi.chat, and a phone needs the room
chat = f"""<div id="chat" data-api="{API}" data-live>
<div class="room-head" data-signed-in hidden>
<div class="who">{BY}<br><span class="muted small" id="chat-who">Meet people who love what you love.</span></div>
</div>
<div class="sp-16" data-signed-in hidden></div>
<div class="room" id="room">
<div id="intro" data-signed-out>
<div id="lessons" data-api="{API}">
{signed_out}
</div>
<div id="sign-thread" aria-live="polite"></div>
</div>
<div id="room-top" class="room-top">
<div id="chat-tools" class="room-tools" role="toolbar" aria-label="Your lists" data-signed-in hidden>{"".join(f'<button type="button" class="btn s soft" data-ctl="{k}" aria-pressed="false" aria-controls="chat-panel">{icon(i)}{w}</button> ' for k, i, w in CONTROLS)}</div>
<div id="chat-drift" class="drift" aria-live="off" hidden></div>
{radio_mini(True)}
</div>
<div id="chat-log" aria-live="polite" data-signed-in hidden><div class="empty" data-empty>{tile("talk", "doremi", 56)}<div class="sp-12"></div><span class="title">Say what you love.</span><span class="muted">Each message reaches people into it. Help, above, shows how it all works.</span></div></div>
<div id="chat-panel" class="ctl" role="region" aria-labelledby="ctl-title" hidden></div>
{under_maintenance("/")}<div data-signed-in hidden>
{tour_card}
<div id="chat-emojis" class="emojis" role="group" aria-label="Emoji" hidden>{emoji_buttons}</div>
<div id="chat-attached" class="attached" hidden></div>
<div id="chat-hints" class="hints" role="listbox" aria-label="Suggestions" hidden></div>
<form id="chat-write" data-no-veil>
<div class="composer">
{round_button("clip", "Add photos (up to 3)", ' id="chat-attach"', "page")}
<label for="chat-text" hidden>Message</label>
<textarea id="chat-text" rows="1" maxlength="4096" enterkeyhint="send"{QUIET_FIELD} placeholder="Write about what you love…"></textarea>
{round_button("mic", "Dictate", ' id="chat-mic" hidden', "page")}
{round_button("smile", "Emoji", ' id="chat-emoji" aria-expanded="false" aria-controls="chat-emojis"', "page")}
{round_button("bot", "Ask the AI helper", ' id="chat-ai" aria-pressed="false" title="Ask the AI helper: only you see its answers"', "page")}
{round_button("voice", "Record a voice message", ' id="chat-voice" aria-pressed="false" hidden', "page")}
{round_button("send", "Send", ' id="chat-send" data-submit', "solid")}
</div>
<input type="file" id="chat-files" accept="image/jpeg,image/png,image/webp" multiple hidden>
</form>
<p class="muted small"><span id="chat-status" role="status" aria-live="polite"></span><span class="keys" id="chat-keys"><br>
<kbd>Enter</kbd> sends, <kbd>Shift</kbd> + <kbd>Enter</kbd> starts a new line.</span></p>
</div>
<form id="chat-sign" data-signed-out novalidate>
<div class="composer" id="sign-in">
<label for="chat-email" hidden>Email</label>
<input class="compose-input" id="chat-email" name="email" type="email" autocomplete="email" inputmode="email" enterkeyhint="send" maxlength="254" placeholder="Your email…">
<label for="chat-code" hidden>Code</label>
<input class="compose-input" id="chat-code" name="code" autocomplete="one-time-code" enterkeyhint="go" maxlength="600" placeholder="The link or code from your email…" hidden>
{action("Start without an email", "solid", "s", None, ' id="chat-guest"')}
{round_button("send", "Send", ' data-submit', "solid")}
</div>
<div class="sp-8"></div>
<div id="chat-again" hidden>{action("Use another email, or send a new code", "soft", "s")}</div>
</form>
</div>
<div class="sign-after" data-signed-out>
{sign_with}
<p class="muted small">Without an email, the account is deleted after 24 hours, unless you add your email. By signing in, you agree to the <a href="/legal/terms_of_use/">Terms of Use</a> and <a href="/legal/privacy_policy/">Privacy Policy</a>, and that what you write is used to match you, including anything sensitive you choose to share.</p>
</div>
{CAPTCHA}
</div>"""

page("/", f"doremi.chat | {BRAND}", DOREMI_ABOUT,
     "doremi", gap(8) + chat, extra=APP_HEAD + ld({"@graph": [ORGANIZATION, WEBSITE, DOREMI_APP]}),
     scripts=("voice", "chat", "install", "radio"), also=("/doremi.chat/",), look="chat-page")

# ---------- your account: its own page, the person at the top ----------
# signed out, it signs you in (your email, or none: then the account is deleted after 24 hours, and it counts down).
# signed in, it's everything about the account. account.js runs it, with the chat's sign-in
sign_box = f"""<span class="title">Sign in</span>
<p class="muted small">With your email: we send it a code, a one-time password. New here? That's signing up.</p>
<form id="you-sign" class="row" novalidate>
<label for="you-email-in" hidden>Email</label>
<input class="field" id="you-email-in" type="email" autocomplete="email" inputmode="email" maxlength="254" placeholder="you@example.com">
<label for="you-code-in" hidden>Code</label>
<input class="field" id="you-code-in" autocomplete="one-time-code" maxlength="600" placeholder="The link or code from your email" hidden>
{action("Send", "solid", "s", None, ' data-submit')}
</form>
<div id="you-again" hidden><div class="sp-8"></div>{action("Use another email, or send a new code", "soft", "s")}</div>
{sign_with}
<p class="muted small" id="you-sign-status" role="status"></p>"""
guest_box = f"""<span class="title">Or without an email</span>
<div id="you-resume" hidden><p><b>Continue where you left off</b><br><span class="muted small" id="you-resume-when"></span></p>
{action("Continue", "solid", "s", None, ' id="you-resume-go"')} {action("Forget it", "soft", "s", None, ' id="you-resume-forget"')}<div class="sp-16"></div></div>
<p class="muted small">An account right away, deleted after 24 hours with everything in it. Add your email any time before then to keep it.</p>
{action("Start without an email", "page", "s", None, ' id="you-guest"')}"""
# email perks: what an email opens, one line each, for an account without one (chat.js has the same lines)
EMAIL_PERKS = ["Keep your account past today", "Contacts: connect with people, and see when they're here", "Voice messages",
               "New channels reach everyone into them, not only the closest 3",
               "More than 5 saved discoveries and 30 messages an hour",
               "Links to people who aren't your contacts, after a few days",
               "Your dot: green when you're here, blue in sheer.wtf, not grey",
               "Up to 7 accounts on one email, each with its own plan", "Names on our domains, like alice.needs.mom",
               "Sign in with it on any browser"]
email_box = f"""<span class="title">Your email</span>
<p class="muted small"><b id="you-email">…</b></p>
<div id="you-left" hidden>
<span class="label">Deleted in</span>
<div class="you-clock" id="you-clock" role="timer" aria-live="off">24:00:00</div>
<p class="muted small">Without an email, it all goes at zero. Add yours to keep it.</p>
<form id="you-keep" class="row" novalidate>
<label for="you-keep-email" hidden>Your email</label>
<input class="field" id="you-keep-email" type="email" autocomplete="email" inputmode="email" maxlength="254" placeholder="you@example.com">
<label for="you-keep-code" hidden>Code</label>
<input class="field" id="you-keep-code" autocomplete="one-time-code" maxlength="600" placeholder="The link or code from your email" hidden>
{action("Keep it", "solid", "s", None, ' data-submit')}
</form>
{keep_with}
<p class="muted small" id="you-keep-status" role="status"></p>
<span class="label">With an email you can…</span>
<ul class="you-perks">{"".join(f'<li>{icon("lock", "i lock-i")} {e(w)}</li>' for w in EMAIL_PERKS)}</ul>
</div>
<div id="you-mail" hidden>
<label class="pick toggle"><input type="checkbox" id="you-mail-on" switch> Email me now and then about messages nothing else could bring me</label>
<p class="muted small">WhatsApp, Messenger and Instagram only let us write within 24 hours of your last message there. Past that, without notifications in a browser, at most one email a day says what came.</p>
</div>"""
browser_box = f"""<span class="title">This browser</span>
<p class="muted small">Signed in here. Your chat is one click away.</p>
{pill("Open the chat", "/doremi.chat/#chat", "solid", "s", "doremi")} {action("Sign out", "soft", "s", "out", ' id="you-out"')}
<div id="you-out-confirm" hidden><div class="sp-10"></div><b>Sign out of this browser?</b> <span class="muted small" id="you-out-note">Your chat stays as it is.</span><div class="sp-8"></div>{action("Sign out", "solid", "s", None, ' id="you-out-yes"')} {action("Stay", "page", "s", None, ' id="you-out-no"')}</div>"""

# ---------- notifications: how to turn them on, device by device, for when the bell can't simply do it ----------
# the harder cases, each its own page below
NOTE_TROUBLE = [("blocked", "privacy0", "Blocked", "Allow them again, browser by browser"),
                ("iphone", "notify", "iPhone and iPad", "From the Home Screen, iOS 16.4 or later"),
                ("browser", "globe", "This device or browser can't", "Devices without them, apps' own browsers, private windows, Brave, old browsers"),
                ("not-showing", "bell", "Didn't get it?", "Focus, system settings, battery saving")]
page("/doremi.chat/notifications/", "Notifications | doremi.chat",
     "How to turn on doremi.chat's notifications on a phone, tablet or computer: the bell, the Home Screen on iPhone "
     "and iPad, and what to do when they're blocked.",
     "doremi",
     hero(None, "Notifications<br><span>On every device.</span>",
          "Everything doremi.chat sends you comes in the app you last wrote in, and on the web too. When that app holds a "
          "message back, it comes to your browser as a notification instead. "
          "Most of the time it's one tap: sign in, tap the bell at the top, then Turn on notifications. When it isn't, "
          "here's how.")
     + section("each-device", "Devices", "How, on yours.", device_cards)
     + section("blocked", "Blocked", "Said no before?",
               card('<p>Then the browser blocks them for this website until you allow them again: tap the icon left of '
                    'the address (a lock or a slider), find Notifications, choose Allow, and reload. Then tap the bell '
                    'and Turn on notifications.</p>'))
     + section("apps", "From an app", "Writing in WhatsApp or Telegram?",
               card('<p>Send <code>%</code> to doremi.chat in the app: it answers with your own link. Open it on the '
                    'phone or computer you want notifications on, and turn them on there. Each device and browser '
                    'turns them on by itself.</p>'))
     + section("trouble", "When it doesn't work", "The bell says what went wrong, and links here.",
               "".join(f'<a class="link-row" href="/doremi.chat/notifications/{slug}/">{tile(icon_, "doc", 40)}<span class="words">'
                       f'<span class="title">{e(title)}</span><span class="muted small">{e(what)}</span></span></a>'
                       for slug, icon_, title, what in NOTE_TROUBLE)))


# the harder cases, a page each: what the bell links to when that's what went wrong
NOTE_TROUBLE_PAGES = {
    "blocked": ("Blocked<br><span>Allow them again.</span>",
                "Said no when the browser asked, or blocked them later? The browser remembers it for this website "
                "until you allow them again. Find yours, then tap the bell and Turn on notifications.",
                [("Chrome on a computer", ["Click the icon left of the address (a slider or a lock).", "Turn on Notifications, or choose Allow next to it.", "Reload the page."]),
                 ("Chrome on Android", ["Tap ⋮, then Settings, then Site settings, then Notifications.", "Find idealistic.company and choose Allow.", "If it's still quiet: Android's Settings, Apps, Chrome, Notifications: on."]),
                 ("Safari on a Mac", ["Safari, then Settings, then Websites, then Notifications.", "Find idealistic.company and choose Allow."]),
                 ("iPhone and iPad", ["Settings, then Notifications.", "Find doremi.chat (the one on your Home Screen) and turn on Allow Notifications."]),
                 ("Firefox", ["Click the icon left of the address, then the cross next to Send notifications: Blocked.", "Reload the page."]),
                 ("Edge", ["Click the icon left of the address, then Permissions for this site.", "Set Notifications to Allow, and reload."]),
                 ("Samsung Internet", ["Tap ⋮, then Settings, then Sites and downloads, then Notifications.", "Find idealistic.company and allow it."])]),
    "iphone": ("iPhone and iPad<br><span>From the Home Screen.</span>",
               "Apple lets websites send notifications only once they're on your Home Screen, from iOS and iPadOS "
               "16.4 on. It takes a minute, once.",
               [("Up to date", ["Settings, then General, then Software Update: 16.4 or later."]),
                ("On your Home Screen", ["Open doremi.chat in Safari (or Chrome, Edge or Firefox, from iOS 17).", "Tap Share, then Add to Home Screen, then Add."]),
                ("From there", ["Open iDEALISTIC® from its icon on your Home Screen, and sign in: it's separate from the browser.", "Tap the bell at the top, then Turn on notifications, and Allow."]),
                ("Later", ["To turn them off: Settings, then Notifications, then doremi.chat."])]),
    "browser": ("This browser<br><span>Can't, or won't.</span>",
                "Some devices and browsers can't receive web notifications, and some are set not to. Which one is yours?",
                [("Inside an app", ["Instagram, Facebook, TikTok, Telegram and other apps open links in a browser of their own, which can't show notifications.", "Tap ⋯ (or Share) and choose Open in Safari, or Open in Chrome."]),
                 ("A private window", ["Private and incognito windows forget everything when they close, notifications too, and Chrome turns them down there by itself.", "Open doremi.chat in a normal window."]),
                 ("Brave", ["Open Settings, then Privacy and security.", "Turn on Use Google services for push messaging, then restart Brave."]),
                 ("Site data blocked", ["If the browser blocks cookies and site data for every website, it can't keep notifications either.", "Allow site data for idealistic.company in the browser's settings."]),
                 ("An old browser", ["Internet Explorer and old versions of others can't show them.", "Use a current Chrome, Edge, Firefox, Safari or Samsung Internet."]),
                 ("A device without them", ["Some devices have no web notifications at all: iPhones and iPads before iOS 16.4, e-readers, smart TVs, game consoles and cars.", "Turn them on on your phone or computer instead: each device turns them on by itself."]),
                 ("No Google services", ["Some Android phones come without Google's services, so Chrome there can't get notifications.", "Firefox gets them anyway: open doremi.chat in Firefox and turn them on there."])]),
    "not-showing": ("Didn't get it?<br><span>Usually the system.</span>",
                    "The test went out, but nothing showed up. Most of the time it's your phone or computer keeping "
                    "quiet, not the browser. In a few seconds it should be there; if not:",
                    [("Focus or Do Not Disturb", ["iPhone and Mac: Focus is on (the moon). Turn it off, or allow doremi.chat in it.", "Android: Do Not Disturb. Windows: Do not disturb, or Focus."]),
                     ("The system has them off for the browser", ["Mac: System Settings, then Notifications, then your browser: Allow.", "Windows: Settings, then System, then Notifications, then your browser: on.", "Android: Settings, then Apps, then your browser, then Notifications: on."]),
                     ("Battery saving", ["Android may hold notifications back to save battery: Settings, then Apps, then your browser, then Battery: Unrestricted."]),
                     ("The browser is closed", ["On a computer, Chrome and Edge show them while they run: turn on Continue running background apps when closed, in their settings.", "Firefox shows them while it's open."]),
                     ("Another browser", ["Each browser turns them on by itself: send % in an app to see which have them."])]),
}

for _slug, (_title, _intro, _parts) in NOTE_TROUBLE_PAGES.items():
    page(f"/doremi.chat/notifications/{_slug}/", f"{re.sub('<[^>]+>', ' ', _title).split('  ')[0].strip()} · Notifications | doremi.chat",
         short_description(_intro), "doremi",
         hero(None, _title, _intro, pill("All about notifications", "/doremi.chat/notifications/", "soft", "s", "bell"))
         + section("how", "How", "Step by step.", cards([f"""<span class="title">{e(name)}</span>
<ol>
{NL.join(f"<li>{e(step)}</li>" for step in steps)}
</ol>""" for name, steps in _parts], 260))
         + section("still", "Still nothing", "Tell us.", card(
             f'<p>Write to us with your device and browser, and what the bell said: we answer.</p>'
             f'{pill("Write to us", "/idealistic.help/?subject=" + quote("Notifications"), "soft", "s", "email")}')))


look_box = f"""<span class="title">Look</span>
<p class="muted small">How this website looks on this device: like its own apps, like another system's or an older one, or plain.</p>
{look_list("look")}"""


page("/account/", f"Your account | {BRAND}",
     "Your doremi.chat account: sign in with your email or without one, and everything about the account in one place.",
     "account",
     hero(None, "Your account<br><span>All of it, here.</span>",
          "Sign in, see your account, choose your username, add and switch accounts, download your data, sign out or delete it all.")
     + f"""<div id="you-page" data-api="{API}">
<div data-out>{cards([sign_box, guest_box], 420, "raised")}
<div class="sp-12"></div>
<p class="muted small">By signing in, you agree to the <a href="/legal/terms_of_use/">Terms of Use</a> and <a href="/legal/privacy_policy/">Privacy Policy</a>, and that what you write is used to match you, including anything sensitive you choose to share.</p>
{CAPTCHA}</div>
<div data-in hidden><div id="you-standing" hidden>{cards([standing_box], 420, "raised standing")}<div class="sp-20"></div></div>
{cards([email_box, username_box, browser_box], 340, "raised")}
<div class="sp-20"></div>
{cards([accounts_box, names_box], 420, "raised")}
<div class="sp-20"></div>
{cards([profile_box, saved_box], 420, "raised")}
<div class="sp-20"></div>
{cards([data_box, delete_box], 420, "raised")}</div>
</div>
<div id="look" class="look-only">{section("look", "Look", "Your device's, or another.", cards([look_box], 420, "raised"))}</div>
<div class="look-only about-row"><a class="row-link" href="/about/">{icon("company")}<span>About</span></a></div>""", scripts=("account",), index=False)



# the sitemap: every page that should be found, with the day it last changed where we know it (news)
(ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                  + "".join(f"  <url><loc>{SITE}{p}</loc>" + (f"<lastmod>{LASTMOD[p]}</lastmod>" if p in LASTMOD else "")
                                            + "</url>\n" for p in SITEMAP) + "</urlset>\n", encoding="utf-8")


# ---------- llms.txt: who we are and every page, in plain markdown, for ai crawlers (llmstxt.org) ----------
# made from the same data as the pages, so it never says more than they do. llms-full.txt adds the help answers, the
# plans, the radio's stations and the news, written out
def md_link(path):
    return f"{SITE}{path}"


# an answer's html as markdown: its paragraphs apart, its lists as lists
def md_text(html):
    blocks = re.sub(r"</p>|</ul>|</ol>|<br\s*/?>", "\x03", re.sub(r"<li[^>]*>", "\x02- ", html)).split("\x03")
    return "\n\n".join("\n".join(x for x in map(plain_text, b.split("\x02")) if x) for b in blocks if plain_text(b))


def md_page(path):
    title, description = PAGES[path]
    return f"- [{title.replace(f' | {BRAND}', '')}]({md_link(path)}): {description}"


NEWS_PATHS = [f"/idealistic.news/{slug}/" for slug, *_ in NEWS]
NAV_PATHS = [path for _, _, path in NAV if path in PAGES]
llms = [f"# {BRAND}", "", f"> {plain_text(FAQ[0][1])}", "",
        f"{COMPANY}, registered in Estonia under registry code {REGISTRY_CODE}, {ADDRESS}. {BRAND} is an EU trademark, "
        f"no. {TRADEMARK_NUMBER}. Our address is {SITE}.", "",
        "## Products and places", ""] + [md_page(p) for p in NAV_PATHS] + [
        "", "## This website", "", WEBSITE_LINE, ""] + [
        f"- {look_heading(system)}: {', '.join(name for _, name, _ in looks)}" for system, looks in LOOKS if system != "Automatic"] + [
        "", WEBSITE_MORE, f"How to install it, device by device: {md_link('/idealistic.app/#install')}",
        "", "## Contact", "",
        f"- Email: {SEND_EMAIL}. We always reply from {REPLY_EMAIL}. {SUPPORT_NOTE}",
        f"- [Help]({md_link('/idealistic.help/#contact')}): questions and answers, and writing to us",
        f"- [Company record]({COMPANY_DETAILS}): {COMPANY} in the Estonian Business Register",
        f"- [Trademark record]({TRADEMARK_URL}): {BRAND} at the EUIPO",
        "", "## Pages", ""] + [md_page(p) for p in SITEMAP if p not in NAV_PATHS and p not in NEWS_PATHS] + [
        f"- [Everything in one file]({md_link('/llms-full.txt')}): these pages' help answers, plans, radio stations and news, written out",
        "", "## Optional", ""] + [md_page(p) for p in NEWS_PATHS if p in PAGES]
(ROOT / "llms.txt").write_text("\n".join(llms) + "\n", encoding="utf-8")

full = llms[:llms.index("## Pages")]
full += ["## Club: the plans for doremi.chat", "",
         f"Free: {FREE_LIMITS}.", ""] + [f"- €{PLAN_PRICE} a month: {plan_line(s)}" for s in PLANS] + ["", VAT_HINT, ""]
full += ["## Help: questions and answers", ""]
for q, a in FAQ:
    full += [f"### {q}", "", md_text(a), ""]
full += ["## Radio", "", PAGES["/radio/"][1], ""] + [f"- {s['name']}, {s['freq']}: {s['line']} ({', '.join(s.get('genres', []))})" for s in RADIO["stations"]] + [""]
full += ["## News", ""]
for slug, date, title, summary, paragraphs in NEWS:
    full += [f"### {title}", "", f"{news_date(date)}. {md_link(f'/idealistic.news/{slug}/')}", ""]
    full += [line for p in paragraphs if "<form" not in p for line in (md_text(p), "")]
full += ["## Pages", ""] + [md_page(p) for p in SITEMAP]
(ROOT / "llms-full.txt").write_text("\n".join(full) + "\n", encoding="utf-8")
assert "\x00" not in "".join(full)


# ---------- read aloud: what the backend has to make, and what it costs ----------
# speech.json: every paragraph now, by hash. speech_sent.json: the ones the backend already has (speech_sync.py keeps
# it). the new ones are what a change costs: once per voice
(ROOT.parent / "speech.json").write_text(_json.dumps(SPEECH, ensure_ascii=False, indent=0, sort_keys=True), encoding="utf-8")
_sent_file = ROOT.parent / "speech_sent.json"
_sent = set(_json.loads(_sent_file.read_text(encoding="utf-8"))) if _sent_file.exists() else set()
_new = {h: t for h, t in SPEECH.items() if h not in _sent}
_chars = sum(len(t) for t in _new.values())
print(f"read aloud: {len(SPEECH)} paragraphs, {len(_new)} new ({_chars:,} characters): "
      f"${_chars / 1000 * SPEECH_PRICE:.2f} a voice, ${_chars / 1000 * SPEECH_PRICE * len(SPEECH_VOICES):.2f} for our "
      f"{len(SPEECH_VOICES)}")

# the universe's tour (sheer.wtf/universe/try.js, TOUR): its 🤖 guide's lines, read aloud only in that helper's own
# voice. speech_tour.json: the voice and its lines by hash; speech_sync.py sends them and makes each in that one voice
_try_js = (ROOT / "sheer.wtf/universe/try.js").read_text(encoding="utf-8")
_tour = _json.loads(re.search(r"/\*tour\*/(\{.*?\})/\*end\*/", _try_js, re.S).group(1))
_helpers = _json.loads(re.search(r"/\*helpers\*/(\[.*?\])/\*end\*/", _try_js, re.S).group(1))
_tour_voice = next(h["voice"] for h in _helpers if h["key"] == _tour["guide"])
assert _tour_voice in dict(SPEECH_VOICES), _tour_voice
TOUR_SPEECH = {__import__("hashlib").sha256(t.encode("utf-8")).hexdigest()[:16]: t for t in _tour["lines"].values()}
(ROOT.parent / "speech_tour.json").write_text(_json.dumps({"voice": _tour_voice, "texts": TOUR_SPEECH}, ensure_ascii=False, indent=0, sort_keys=True), encoding="utf-8")
_tour_new = {h: t for h, t in TOUR_SPEECH.items() if h not in _sent}
_tour_chars = sum(len(t) for t in _tour_new.values())
print(f"the tour: {len(TOUR_SPEECH)} lines, {len(_tour_new)} new ({_tour_chars:,} characters): "
      f"${_tour_chars / 1000 * SPEECH_PRICE:.2f} in {_tour_voice} only")
