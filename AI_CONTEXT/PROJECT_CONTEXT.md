# What the user is building

RailStudio helps depot staff prepare bilingual railway coach signage and order documents. The core job is to find a train, reuse its approved artwork, adjust quantities and warranty status for this run, and produce matching boards and paperwork. Saving again should update the cloud project with a revision. A user should not have to rebuild a train to repeat an order.

The product is a modular React editor replacing the original single-file generator. The production repository is unitrix2/panel. The historical ZIP in backup is a reference, not the app to serve. A sibling central CNB app launches RailStudio through Tools. The fire registry is a separate tool and repository.

## Walkthrough

1. Open Train or a saved cloud project. Choose normal or linked service. Enter both directions, Hindi and English names and train numbers as strings.
2. Review the panel, destination, name plate, unreserved and coach variants. Edit artwork directly using the floating inspector. Choose language, background photos, synchronized elements and panel footer.
3. Mark designs New or Warranty, including partial splits. Select boards and quantities. Check the area and price calculator where needed.
4. Preview the print sheets and optional demand letter. Choose A4 or actual size and an allowed format. Temporary export changes should stay out of the master.
5. Reopen the project later, inspect versions or copy it. Super Admin configures defaults, roles and depot settings.

See [feature inventory](knowledge/FEATURES.md) for shipped capabilities and [roadmap](planning/ROADMAP.md) for deferred work. A historical suggestion is not authorization to implement it.
