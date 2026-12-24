# Muddy Marsh Pottery

The shop website. Marg manages her mugs in the Square app, and the site reads
them from Square. Nobody edits the website to add, price or remove a mug.

| Part | What it does |
| --- | --- |
| Square | Mugs, photos, prices, stock, payments, orders |
| GitHub | Stores this code |
| Netlify | Puts the site online, and holds the Square key privately |

## Set it up

### 1. GitHub
1. Create a new **private** repository called `muddy-marsh-pottery`.
2. On its page choose **uploading an existing file**, then drag in everything
   inside this folder (not the folder itself). Commit.

Check that `netlify.toml` shows at the top level of the repository.

### 2. Netlify
1. Add a new project, import it from GitHub, and pick the repository.
2. Leave the build settings as they are (`netlify.toml` fills them in). Deploy.

The site is now online with sample mugs and checkout switched off.

### 3. Square, with pretend money first
Use **Marg's own** Square account, so payments go to her bank.

1. Sign in at https://developer.squareup.com and create an application.
2. In its **Sandbox** settings, copy the access token (Credentials) and the
   location ID (Locations).
3. In Netlify, add these environment variables, available to Functions:

   | Name | Value |
   | --- | --- |
   | `SQUARE_ACCESS_TOKEN` | the token. Mark it as secret |
   | `SQUARE_LOCATION_ID` | the location ID |
   | `SQUARE_ENV` | `sandbox` |
   | `SHIPPING` | dollars per order, such as `18`, or `square` to use rates set up in Square |

4. Trigger a new deploy.
5. Open the Sandbox Square Dashboard from the developer site. Add a test item
   with a photo, a price and a stock count of 1.
6. On the site, buy it. Check the total and the shipping charge.

The token can do anything in the Square account. Keep it out of GitHub, email
and chats.

### 4. Go live
1. Change `SQUARE_ACCESS_TOKEN` and `SQUARE_LOCATION_ID` to the **Production**
   ones, and `SQUARE_ENV` to `production`. Deploy again.
2. Marg adds her mugs (see `MARGS-GUIDE.md`).
3. Buy one mug yourself and refund it in Square. Confirm that its stock went
   down and that the shipping and tax are right.

## Good to know
- **Every** active Square item with a photo and a price shows on the site. To
  keep one off it, leave out the photo.
- Changes in Square can take a minute or two to appear.
- `SHIPPING` is one price per order, however many mugs and wherever they go.
  For different rates by region, set them up in Square and use `square`.
- Stock is checked when someone presses "Check out", but Square doesn't hold the
  mug while they pay. If two people pay for the same mug, refund the second.
- Tax follows the settings on each item in Square.
- Words are in `public/index.html`, photos in `public/images`. Saving a
  change on GitHub updates the site by itself.
- Run the tests with `npm test`.
