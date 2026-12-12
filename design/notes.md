# Design notes

Mobile web, one column, 390 pt wide design, light theme. References are in `design/refs/`.

## Screen 1: Search

| Top to bottom | From |
|---|---|
| App name "Still Worth It?" as a 28 pt title | Airbnb "Where?" card |
| Search field, 48 pt high, 12 pt radius, magnifier icon | Airbnb search |
| Horizontal row of status chips: All, Rising, Steady, Seasonal, Cooling, Peaked. Selected chip is filled | Spotify search chips |
| Place rows: 48 pt thumbnail (top video's `thumbnailMediaUrl`), place name, one grey line "N videos, X views", status pill on the right | Airbnb suggested destinations rows |

## Screen 2: Place page

| Top to bottom | From |
|---|---|
| Back arrow, place name, status pill and "N videos from TikTok, Instagram, YouTube" meta line | Google Maps place header |
| Big number: views in the selected month, 40 pt. Under it the change against the previous month, in accent or red | PayPal, N26 |
| Line chart of monthly views, no axes or grid, 220 pt high. High and low points labelled | N26 |
| Drag: vertical cursor line with a dot; the big number and a small date label follow the finger; the line right of the cursor fades to grey | TradingView |
| Range pills: 3M, 6M, 1Y, All | PayPal |
| 3-up stat row: peak month, videos in last 60 days, top platform | Apple Maps stat row |
| Full-width button "Is it still worth it?" | Airbnb Reserve button |

## Screen 3: Verdict

| Top to bottom | From |
|---|---|
| Verdict headline (Worth it / Wait / Skip) with the status pill | Beli score circles, as one large label |
| "Creators say": a short paragraph built from captions and transcripts, with the line "From N videos" under it | Amazon "Customers say" |
| "Often mentioned" chips with counts | Google Maps "People often mention" |
| Two or three quoted transcript lines, each with creator handle and avatar-sized thumbnail | Google Maps review summary quotes |
| Video cards, 2 columns, 9:16 thumbnail, view count bottom-left on the image, platform icon top-left, @handle and posted date under | TikTok grid (count on tile), YouTube cards (text under) |
| Tapping a card opens `videoUrl` | |

## Font

Inter, weights 400, 500 and 700. Sizes 12, 14, 16, 20, 28, 40. Numbers use tabular figures.

## Colour

| Role | Hex |
|---|---|
| Ink (text, filled chips, primary button) | `#111111` |
| Accent (chart line, positive change, links) | `#00B86B` |
| Grey 700 (secondary text) | `#4A4A4A` |
| Grey 500 (meta text, inactive chart) | `#8A8A8A` |
| Grey 200 (dividers, chip borders) | `#E4E4E4` |
| Grey 50 (cards, search field) | `#F5F5F5` |
| White (background) | `#FFFFFF` |

Negative change and the Cooling and Peaked pills are the only other colours on screen.

## Spacing

4, 8, 12, 16, 24, 32, 48. Page margin 16. Card radius 12. Pills fully rounded, 28 high, 12 horizontal padding.

## Status pills

| Status | Text | Background |
|---|---|---|
| Rising | `#00804A` | `#E0F7EC` |
| Steady | `#1D5FD1` | `#E4EEFD` |
| Seasonal | `#7A4FD6` | `#EFE8FC` |
| Cooling | `#B26A00` | `#FFF1D6` |
| Peaked | `#C62828` | `#FDE7E7` |
