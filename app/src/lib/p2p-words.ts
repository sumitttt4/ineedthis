/**
 * Words for P2P room codes ("maple-river-otter-lantern"): short, concrete, easy to say aloud and
 * type on a phone. 256 words, so a 4-word code carries 32 random bits; rooms also expire after
 * 10 minutes and accept exactly one receiver.
 */
export const ROOM_WORDS = [
  "acorn", "amber", "anchor", "apple", "apron", "arch", "arrow", "aspen", "atlas", "attic",
  "autumn", "badge", "bagel", "bamboo", "banjo", "barley", "basil", "basket", "beach", "beacon",
  "bean", "bear", "beaver", "bell", "berry", "birch", "bison", "blanket", "bloom", "blossom",
  "boat", "bonnet", "boot", "bottle", "branch", "bread", "breeze", "brick", "bridge", "brook",
  "broom", "bubble", "bucket", "bunny", "butter", "cabin", "cactus", "camel", "candle", "canoe",
  "canyon", "carpet", "carrot", "castle", "cedar", "cello", "chalk", "cherry", "chess", "chimney",
  "cider", "cinnamon", "circle", "citrus", "cliff", "clock", "cloud", "clover", "coast", "cobalt",
  "cocoa", "comet", "compass", "copper", "coral", "cotton", "cougar", "crane", "crayon", "creek",
  "cricket", "crystal", "cup", "daisy", "delta", "desert", "diamond", "dolphin", "dove", "dragon",
  "drum", "dune", "eagle", "echo", "elbow", "ember", "emerald", "falcon", "feather", "fern",
  "fiddle", "field", "fig", "finch", "fjord", "flame", "flint", "flute", "forest", "fossil",
  "fox", "frost", "garden", "garnet", "gecko", "ginger", "glacier", "globe", "goose", "granite",
  "grape", "gravel", "harbor", "hazel", "heron", "hill", "honey", "horizon", "igloo", "indigo",
  "iris", "island", "ivory", "jacket", "jade", "jasmine", "jelly", "jungle", "kayak", "kettle",
  "kite", "koala", "ladder", "lagoon", "lake", "lantern", "lark", "lava", "lemon", "lilac",
  "lily", "linen", "lizard", "llama", "lobster", "lotus", "magnet", "mango", "maple", "marble",
  "meadow", "melon", "mint", "mirror", "mitten", "moon", "moss", "mountain", "muffin", "nectar",
  "needle", "nest", "nutmeg", "oak", "oasis", "ocean", "olive", "onion", "orbit", "orchid",
  "otter", "owl", "paddle", "panda", "paper", "parrot", "peach", "pearl", "pebble", "pencil",
  "pepper", "piano", "pillow", "pine", "planet", "plum", "pocket", "pond", "poppy", "prairie",
  "puffin", "pumpkin", "quartz", "quill", "quilt", "rabbit", "radish", "rain", "raven", "reef",
  "ribbon", "river", "robin", "rocket", "rose", "ruby", "saddle", "saffron", "sage", "salmon",
  "sand", "satin", "seal", "shell", "sierra", "silver", "sky", "slate", "sloth", "snow",
  "sparrow", "spruce", "squash", "star", "stone", "storm", "sugar", "summit", "sun", "swan",
  "tango", "teapot", "thistle", "thunder", "tiger", "timber", "toast", "topaz", "tulip", "tundra",
  "turtle", "valley", "velvet", "violet", "volcano", "wagon",
] as const;
