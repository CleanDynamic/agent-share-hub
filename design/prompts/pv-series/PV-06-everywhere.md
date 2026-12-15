# PV-06: every page opens it

Branch `pv-06-everywhere`. Pull request title: **PV-06 the picture viewer everywhere**.

## Part 0

Plan file. Take PV-00's table of every place a picture can be pressed. For each, record:
- what it holds of the build: post, media, counts, the reader view;
- what it would have to load.

## Part 1: one way in

Every place that shows a build's pictures opens the viewer on that picture, with that build's items:
- Home (`FeedPost`, `RebuildPost`, `PhoneHome`, `HomeView`);
- profiles (`ProfileFeed`, `ProfilePhone`);
- OpenBuilds (`PostCard`, posts and replies that attach a build);
- Library;
- `AttachmentStrip`.

What a page lacks is loaded when the viewer opens, with the build page's own reads:
- the post document;
- the media's signed sources;
- the counts;
- the reader view for the Map.

The viewer opens at once on the pressed picture, from what the card already holds, and fills in the rest as it arrives. The Map item appears when its view has loaded. A failed load shows the pictures that are there and leaves out the Map, with no error text in the viewer.

## Part 2: scope

The viewer holds that one build's items and nothing else:
- **On a feed:** the next swipe after the Map never goes to the next post.
- **An OpenBuilds post's own pictures:** they form the post's items. If the post attaches one build, that build's Map is last. If it attaches none, there is no Map.

## Part 3: cards that link

A card whose picture is today a link to the build (`GalleryCard`, `FeedPost` without `preview`) keeps its link everywhere except the picture itself, which opens the viewer. The card's title still goes to the build page.

## Checks

- **Unit tests:** each page's press opens the right build's items at the right index; an OpenBuilds post with no build has no Map.
- **Playwright:** open from a Home card and from a profile card, on phone and desktop, swipe or press past the Map and confirm it stops.
