// Everyday words for the secret word. The level decides which list is used. American and British spellings match in all of them.
const list = s => s.trim().toUpperCase().split(/\s+/);
export const LEVELS = {
  easy: { name: 'Easy', letters: '4 or 5 letters', speed: 1, words: list(`
apple beach bread brick bunny camel candy chair cloud clown crown daisy dance dream dress drink drum duck eagle earth
fairy flame float flute frog fruit ghost giant globe goat grape grass green happy heart honey horse house igloo jelly
juice kite koala lemon light lion lucky magic mango maple medal melon money moon mouse mouth music night nose ocean
onion otter owls paint panda paper party peach pearl penny piano pilot pizza plane plant plate pond pony prize puppy
queen quiz rain river robot salad sand scarf shark sheep shell shirt shoe skate sleep smile snail snake snow sock
spoon sport stamp star storm straw sugar swan swim table tent tiger toast tooth torch towel tower toys train tree
truck wagon watch water whale wheel white wind witch wolf world yacht zebra bear bike bird boat book cake card
castle`).filter(w => w.length < 6) },
  medium: { name: 'Medium', letters: '6 or 7 letters', speed: 1.18, words: list(`
airport animal autumn badger bakery balloon banana barrel basket beaver bicycle biscuit blanket blossom bottle bridge
bubble bucket buffalo burger butter button cabbage cactus camera candle captain caravan carpet carrot castle cheetah
cherry chicken circus coconut coffee concert cookie cottage cowboy cricket crystal cushion custard dentist desert
diamond dinner doctor dolphin donkey dragon engine evening falcon farmer feather finger flower football forest
freezer garden giraffe glasses gorilla granny guitar hammer hamster harbour helmet holiday iceberg island jacket
journey jungle kettle kitchen kitten ladder lantern laundry leopard library lizard lobster luggage machine magnet
meadow mermaid mirror monkey monster morning museum mustard necklace needle octopus orange orchard ostrich painter
palace pancake parrot peacock peanut pelican pencil penguin pepper pigeon pillow pirate planet popcorn postman potato
present prince pumpkin puzzle pyramid rabbit raccoon rainbow raisin rocket sailor sandal saucer sausage school
scooter seaside shadow silver singer spider sponge squid stadium station summer sunset teacher teapot temple theatre
thunder ticket tomato tractor treacle trumpet tunnel turkey turnip turtle unicorn vampire village volcano waffle
walrus weather weekend whisker whistle window winter wizard zipper`).filter(w => /^.{6,7}$/.test(w) && !['HARBOUR', 'THEATRE'].includes(w)) },
  hard: { name: 'Hard', letters: '8 or 9 letters', speed: 1.36, words: list(`
adventure alligator ambulance astronaut avalanche backpack badminton baseball bathroom beetroot birthday blackbird
blueberry breakfast broccoli building bulldozer butterfly calendar campfire carnival carousel cathedral celebrate
chameleon champion chemistry chimney chipmunk chocolate cinnamon classroom clockwork coastline computer crocodile
crossword cupboard daffodil dandelion daydream detective dinosaur director doorbell dragonfly driftwood earphones
earthquake elephant elevator envelope explorer festival fireplace firework fisherman flamingo football fountain
furniture gardener generator goldfish gymnast hailstone handshake headlight hedgehog highlight hurricane icebreaker
ingredient invisible jellyfish keyboard kingfisher ladybird landscape lemonade lifeguard lighthouse limousine lollipop
magician marmalade meatball medicine midnight milkshake moonlight mosquito motorbike mountain moustache mushroom
nightmare notebook orchestra overcoat paintbrush parachute parakeet passport pavement penknife peppermint pineapple
platypus playground polar pomegranate porcupine postcard princess professor question railway raincoat raspberry
reindeer reptiles restaurant rucksack sandcastle sandwich satellite saxophone scarecrow scientist scorpion seahorse
signature skeleton skyscraper snowball snowflake snowman spaceship spaghetti squirrel staircase starfish strawberry
submarine suitcase sunflower sunlight sunshine superhero surfboard swimming tambourine telephone telescope toothbrush
tortoise treasure triangle trombone umbrella vegetable volunteer waterfall watermelon wheelbarrow windmill wonderful
xylophone yesterday`).filter(w => /^.{8,9}$/.test(w)) },
};
export const pick = (level, recent, rand = Math.random) => {
  const all = LEVELS[level].words, fresh = all.filter(w => !recent.includes(w)), from = fresh.length ? fresh : all;
  return from[Math.floor(rand() * from.length)];
};
