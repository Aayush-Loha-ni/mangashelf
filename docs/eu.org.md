# EU.org backup domain: mangashelf.eu.org

This file is a backup plan. It is only for use if the `is-a.dev` request is rejected.
The live site stays on `mangashelf.is-a.dev` until then.

## Facts

- Domain: `mangashelf.eu.org`
- Site: https://aayush-loha-ni.github.io/mangashelf/
- GitHub Pages hostname (CNAME target): `aayush-loha-ni.github.io` (no repo name)
- Site repo: https://github.com/Aayush-Loha-ni/mangashelf
- EU.org account: create at https://nic.eu.org/arf/ (no account exists yet)
- Cost: free. No renewal. No ads.
- Status on 2026-12-28: DNS lookup returns NXDOMAIN, so the name looks free. Check it again on https://nic.eu.org/arf/ before you apply.

## Before you apply: set up DNS first

EU.org does not give you DNS. It only delegates the domain to nameservers that you name.
EU.org checks those nameservers when you send the request. The zone must already answer for `mangashelf.eu.org` before you apply.

Use one free DNS host:

- Option A: Hurricane Electric Free DNS (https://dns.he.net/). Nameservers: `ns1.he.net` to `ns5.he.net`. You can add a domain before it is delegated.
- Option B: Cloudflare free plan. Nameservers: the two that Cloudflare shows for your account (for example `ana.ns.cloudflare.com`). Do not guess them.

Steps:

1. Create the free DNS host account.
2. Add a new zone for `mangashelf.eu.org`.
3. Add the records in `docs/eu.org-dns.txt` to that zone.
4. Copy the nameservers that the DNS host shows for the zone. You will type them into the EU.org form.

## EU.org request form

Open https://nic.eu.org/arf/ and create a contact (account) first.
The form asks for your name, email, postal address and phone. The address and phone are personal data, so they are not in this repo.
Use the same email as the is-a.dev request: `aayushlohani38@gmail.com`.

Then request the domain with these values:

- Domain: `mangashelf.eu.org`
- Owner: your EU.org contact handle (for example `AH1234-EUROPE`)
- Nameservers: the nameservers from your DNS host (for example `ns1.he.net`, `ns2.he.net`, `ns3.he.net`, `ns4.he.net`, `ns5.he.net`)
- Description (short, English): "Personal, non-commercial static website. A fan-made library of original manga, manhwa, manhua and comics. Built with React, TypeScript and Vite. Hosted on GitHub Pages at https://github.com/Aayush-Loha-ni/mangashelf"

Read the automated output after you submit. It shows if each nameserver answered.
Then wait for the email that says the request is validated. This can take from a few days to some weeks.
Do not send reminder mail while you wait.

## After EU.org approves the domain

Do these steps in order.

1. Verify the domain in GitHub. Go to your GitHub profile, Settings, Pages, Add a domain. Type `mangashelf.eu.org`. GitHub shows a TXT record. Add that TXT record to the DNS zone. The record name is `_github-pages-challenge-Aayush-Loha-ni.mangashelf.eu.org`. The value is the code GitHub shows. Wait, then click Verify. Keep the TXT record.
2. In the repo, go to Settings, Pages, Custom domain. Type `mangashelf.eu.org` and click Save.
3. Replace the content of `public/CNAME` with `mangashelf.eu.org` (one line, no extra text). A copy is in `docs/CNAME.eu.org`. Commit and push to `main`.
4. Wait for the deploy. GitHub Pages then makes a free HTTPS certificate. This can take from minutes to 24 hours.
5. In Settings, Pages, tick Enforce HTTPS.
6. Check the site at https://mangashelf.eu.org/ (with a trailing slash). The site uses hash routes, so pages look like `https://mangashelf.eu.org/#/browse`.
7. If the site had `mangashelf.is-a.dev` before, remove that custom domain in Settings, Pages, and remove its CNAME record at the is-a.dev side. Keep the is-a.dev PR open until this step is done.

## Check DNS

Run these commands after you add the records:

```text
nslookup -type=A mangashelf.eu.org
nslookup -type=AAAA mangashelf.eu.org
nslookup -type=CNAME www.mangashelf.eu.org
nslookup -type=TXT _github-pages-challenge-Aayush-Loha-ni.mangashelf.eu.org
nslookup -type=NS mangashelf.eu.org
```

The A answers must be the four GitHub Pages addresses. The CNAME answer must be `aayush-loha-ni.github.io`.

## Files

- `docs/eu.org-dns.txt`: DNS records for the zone.
- `docs/CNAME.eu.org`: content to copy into `public/CNAME` after approval.
