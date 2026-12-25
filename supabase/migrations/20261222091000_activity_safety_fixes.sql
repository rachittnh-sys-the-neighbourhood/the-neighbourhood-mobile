-- Safety wording for activities under 3 years. Conservative stop-gap edits,
-- NOT a substitute for the expert review of the full library.
-- content/activity_library.csv carries the same text.

-- Solids were offered from 4 months, including to exclusively breastfed
-- babies. WHO and IAP advise starting at around 6 months. The id keeps its
-- old suffix because existing plans and logs reference it.
update activities set
  age_band = 'm7_9',
  instructions = 'Once your baby has started solids (at around 6 months, with your paediatrician''s go-ahead), offer one very smooth purée at a time while they sit upright, and stay with them throughout. Oral sensory exploration (taste and texture together) is its own skill.'
where id = 'varied-food-textures-m4_6';

update activities set
  instructions = 'Hold a lightweight cloth just above baby''s chest while they lie on back. Wait: let them discover swiping makes it move. Hold it yourself the whole time, and never leave string, ribbon or cloth hanging within reach or in the cot.',
  materials = 'Light cloth'
where id = 'reach-hanging-object-m4_6';

update activities set
  instructions = 'Place large, soft, melt-in-the-mouth puffed snacks on a tray, with baby sitting upright and you beside them the whole time. Watch how they pick up: raking grasp transitioning to pincer grasp. Anything small enough to fit inside a toilet-roll tube is a choking risk, so avoid small objects.',
  materials = 'Large puffed snack'
where id = 'pinch-pick-up-m7_9';

update activities set
  instructions = 'This month use a different fill each week: sand, water, shredded paper, large leaves. Sensory tolerance broadens with variety. Stay within arm''s reach the whole time: skip dried beans and other small fillers, which are a choking risk at this age, and empty any water straight afterwards.'
where id = 'sensory-bin-m16_18';

update activities set
  instructions = 'Thread beads onto a lace together. Fine pincer control plus visual targeting plus threading = high-demand fine motor task. Small beads are a choking risk under 3: choose large ones, sit with your child the whole time, then count the beads and put them and the lace away.',
  materials = 'Large beads + lace'
where id = 'string-small-beads-m28_30';

update activities set
  instructions = 'One large magnet and various household objects. Which ones stick? Systematic testing of a material property. Use a magnet too big to swallow and stay with your child. Never use small or loose magnets: swallowing them is a medical emergency.',
  materials = 'One large fridge magnet + household objects'
where id = 'magnet-exploration-m31_33';
