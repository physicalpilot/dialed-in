/* Dialed In: the deck. Each card is [left idea, right idea, category].
   The first 60 keep their old positions so games already running don't change card.
   Add new cards at the end. */
window.DIALED_CARDS = [
["Boring snack","Exciting snack","Food"],["Cheap date","Fancy date","Love & friends"],["Easy to draw","Hard to draw","Random"],["Mild","Spicy","Food"],
["Useless superpower","Amazing superpower","Random"],["Calm job","Stressful job","Work & school"],["Smells bad","Smells great","Random"],["Tiny","Huge","Random"],
["Old-school","Futuristic","Tech"],["Quiet","Loud","Random"],["Forgettable movie","Unforgettable movie","Movies & TV"],["Bad gift","Perfect gift","Love & friends"],
["Weak excuse","Solid excuse","Work & school"],["Soft","Rough","Random"],["Safe hobby","Risky hobby","Hobbies"],["Lazy Sunday","Busy Sunday","Everyday life"],
["Cringe","Cool","Internet"],["Overpriced","Bargain","Money"],["Breakfast food","Dinner food","Food"],["Clean","Filthy","Everyday life"],
["Bad first-date spot","Great first-date spot","Love & friends"],["Short-lived trend","Here to stay","Internet"],["Normal pet","Weird pet","Animals"],["Kid thing","Grown-up thing","Everyday life"],
["Villain energy","Hero energy","Movies & TV"],["Easy exam","Brutal exam","Work & school"],["Sounds fake","Sounds real","Random"],["Simple tech","Complicated tech","Tech"],
["Rainy day activity","Sunny day activity","Everyday life"],["Lame party trick","Amazing party trick","Party"],["Slow animal","Fast animal","Animals"],["Healthy","Junk","Food"],
["Underdog","Favourite","Sports"],["Bad road trip snack","Great road trip snack","Travel"],["Chill song","Hype song","Music"],["Hard to cook","Easy to cook","Food"],
["Low effort","High effort","Everyday life"],["Useless app","Can't live without it","Tech"],["Boring city","Wild city","Travel"],["Light","Heavy","Random"],
["Bad tattoo idea","Great tattoo idea","Random"],["Weird smell","Normal smell","Random"],["Overrated","Underrated","Random"],["Rookie mistake","Pro move","Random"],
["Cozy","Uncomfortable","Everyday life"],["Ugly building","Beautiful building","Travel"],["Normal flex","Unhinged flex","Internet"],["Sounds tasty","Sounds gross","Food"],
["Rare","Everywhere","Random"],["Easy to lie about","Hard to lie about","Love & friends"],["Fair price","Rip-off","Money"],["Bad karaoke song","Great karaoke song","Music"],
["Starter car","Dream car","Money"],["Safe to touch","Do not touch","Random"],["Background character","Main character","Movies & TV"],["Bad advice","Good advice","Random"],
["Hard to pronounce","Easy to pronounce","Random"],["Short","Long","Random"],["Wet","Dry","Random"],["Dull colour","Loud colour","Random"],

// Food
["Sweet","Savoury","Food"],["Bad pizza topping","Great pizza topping","Food"],["Fast food","Fancy food","Food"],["Messy to eat","Clean to eat","Food"],
["Crunchy","Soggy","Food"],["Comfort food","Diet food","Food"],["Overrated fruit","Underrated fruit","Food"],["Snack","Full meal","Food"],
["Bad smoothie ingredient","Great smoothie ingredient","Food"],["Easy to share","Impossible to share","Food"],["Kids' menu","Chef's menu","Food"],["Hot drink","Cold drink","Food"],
["Weird sandwich","Normal sandwich","Food"],["Cheap eats","Splurge meal","Food"],["Bland","Flavour bomb","Food"],["Gas station food","Five-star food","Food"],
// Movies & TV
["Feel-good movie","Tearjerker","Movies & TV"],["Not scary at all","Terrifying","Movies & TV"],["Bad sequel","Better than the original","Movies & TV"],["Overrated show","Underrated show","Movies & TV"],
["Cartoon villain","Real-life villain","Movies & TV"],["Background extra","Award winner","Movies & TV"],["Binge-worthy","Can't finish it","Movies & TV"],["Cheesy","Gritty","Movies & TV"],
["Kids' movie","Adults only","Movies & TV"],["Bad plot twist","Great plot twist","Movies & TV"],["Forgettable sidekick","Iconic sidekick","Movies & TV"],["Reality TV","Documentary","Movies & TV"],
["Worst movie snack","Best movie snack","Movies & TV"],["Rewatchable","Once is enough","Movies & TV"],["Low budget","Blockbuster","Movies & TV"],
// Music
["Sad song","Happy song","Music"],["Gym song","Sleep song","Music"],["One-hit wonder","Legend","Music"],["Bad wedding song","Perfect wedding song","Music"],
["Elevator music","Concert banger","Music"],["Easy instrument","Hard instrument","Music"],["Road trip song","Study song","Music"],["Guilty pleasure","Proud to like it","Music"],
["Underground","Mainstream","Music"],["Cringe lyrics","Deep lyrics","Music"],["Bad ringtone","Great ringtone","Music"],["Shower song","Stadium song","Music"],
["Throwback","Brand new","Music"],["Annoying earworm","Welcome earworm","Music"],
// Sports
["Easy sport","Hard sport","Sports"],["Boring to watch","Thrilling to watch","Sports"],["Team sport","Solo sport","Sports"],["Safe sport","Dangerous sport","Sports"],
["Bad celebration","Iconic celebration","Sports"],["Weak athlete","Absolute beast","Sports"],["Lazy warm-up","Intense warm-up","Sports"],["Overrated sport","Underrated sport","Sports"],
["Fair play","Dirty play","Sports"],["Backyard game","Olympic event","Sports"],["Sore loser","Good sport","Sports"],["Rookie","Hall of famer","Sports"],
["Indoor sport","Outdoor sport","Sports"],["Cheap to play","Expensive to play","Sports"],["Bad team name","Great team name","Sports"],
// Tech
["Outdated gadget","Cutting-edge gadget","Tech"],["Bad password","Unbreakable password","Tech"],["Useless feature","Must-have feature","Tech"],["Easy to fix","Call a professional","Tech"],
["Battery killer","Battery saver","Tech"],["Smart home fail","Smart home win","Tech"],["Annoying notification","Welcome notification","Tech"],["Tech for grandparents","Tech for gamers","Tech"],
["Overhyped gadget","Underhyped gadget","Tech"],["Bad app name","Great app name","Tech"],["Old phone","New phone","Tech"],["Dies in an hour","Lasts forever","Tech"],
["Helpful robot","Creepy robot","Tech"],["Dead Wi-Fi spot","Perfect Wi-Fi spot","Tech"],
// Internet
["Wholesome post","Unhinged post","Internet"],["Dead meme","Fresh meme","Internet"],["Lurker","Oversharer","Internet"],["Bad comment","Top comment","Internet"],
["Clickbait","Worth the click","Internet"],["Nobody follows them","Famous online","Internet"],["Normal search history","Weird search history","Internet"],["Cancelled","Beloved","Internet"],
["Bad username","Great username","Internet"],["Scam","Legit","Internet"],["Boring video","Viral video","Internet"],["Silent group chat","Chaotic group chat","Internet"],
["Bad profile pic","Great profile pic","Internet"],["Old internet","New internet","Internet"],["Everyone disagrees","Everyone agrees","Internet"],
// Work & school
["Easy class","Hard class","Work & school"],["Boring meeting","Fun meeting","Work & school"],["Teacher's pet","Class clown","Work & school"],["Bad reason to be late","Good reason to be late","Work & school"],
["Dream job","Nightmare job","Work & school"],["Group project hero","Group project ghost","Work & school"],["Sad office perk","Amazing office perk","Work & school"],["Bad first day","Great first day","Work & school"],
["Short commute","Long commute","Work & school"],["Useless degree","Useful degree","Work & school"],["Lazy coworker","Overachiever","Work & school"],["Bad email sign-off","Perfect email sign-off","Work & school"],
["Easy interview question","Tough interview question","Work & school"],["Quiet library","Loud cafeteria","Work & school"],["Pop quiz","Final exam","Work & school"],
// Money
["Cheap","Expensive","Money"],["Waste of money","Worth every penny","Money"],["Splurge","Save","Money"],["Bad investment","Great investment","Money"],
["Not tip worthy","Tip worthy","Money"],["Budget vacation","Luxury vacation","Money"],["Thrifty","Big spender","Money"],["Free","Priceless","Money"],
["Impulse buy","Planned purchase","Money"],["Broke student","Rich uncle","Money"],["Bad side hustle","Great side hustle","Money"],["Cheap gift","Expensive gift","Money"],
["Subscription you forgot","Subscription you love","Money"],["Garage sale find","Auction house find","Money"],
// Travel
["Bad vacation spot","Dream vacation spot","Travel"],["Short trip","Long trip","Travel"],["Tourist trap","Hidden gem","Travel"],["Easy to pack","Hard to pack","Travel"],
["Bad airport","Great airport","Travel"],["Camping","Five-star hotel","Travel"],["Cold destination","Hot destination","Travel"],["Boring layover","Fun layover","Travel"],
["Bad souvenir","Great souvenir","Travel"],["Close to home","Other side of the world","Travel"],["Budget airline","First class","Travel"],["Easy language","Hard language","Travel"],
["Bad travel buddy","Perfect travel buddy","Travel"],["Road trip","Flight","Travel"],["Packed with people","Totally empty","Travel"],
// Animals
["Cute animal","Ugly animal","Animals"],["Harmless animal","Dangerous animal","Animals"],["Small animal","Giant animal","Animals"],["Dumb animal","Smart animal","Animals"],
["Quiet animal","Loud animal","Animals"],["Bad pet name","Great pet name","Animals"],["Lazy animal","Energetic animal","Animals"],["Fluffy","Scaly","Animals"],
["Farm animal","Wild animal","Animals"],["Cute bug","Scary bug","Animals"],["Easy pet","High-maintenance pet","Animals"],["Cat person","Dog person","Animals"],
["Overrated animal","Underrated animal","Animals"],["Cute sea creature","Terrifying sea creature","Animals"],["Worst zoo animal","Best zoo animal","Animals"],
// Love & friends
["Red flag","Green flag","Love & friends"],["Bad pickup line","Smooth pickup line","Love & friends"],["Acquaintance","Best friend","Love & friends"],["Awkward hug","Perfect hug","Love & friends"],
["Bad text reply","Great text reply","Love & friends"],["Clingy","Distant","Love & friends"],["Unromantic","Romantic","Love & friends"],["Bad wingman","Great wingman","Love & friends"],
["Boring date idea","Fun date idea","Love & friends"],["Fake friend","Ride or die","Love & friends"],["Small talk","Deep talk","Love & friends"],["Messy breakup","Clean breakup","Love & friends"],
["Cute couple thing","Cringe couple thing","Love & friends"],["Easy to forgive","Unforgivable","Love & friends"],["Bad roommate","Great roommate","Love & friends"],
// Party
["Bad party game","Great party game","Party"],["Dead party","Wild party","Party"],["Bad party snack","Great party snack","Party"],["Party pooper","Life of the party","Party"],
["Leaves early","Last one standing","Party"],["Bad costume","Great costume","Party"],["Bad host","Great host","Party"],["Chill hangout","All-nighter","Party"],
["Bad playlist","Great playlist","Party"],["Small gathering","Huge crowd","Party"],["Weird party theme","Fun party theme","Party"],["Awkward toast","Great toast","Party"],
["Bad dance move","Great dance move","Party"],["Worst birthday","Best birthday","Party"],["Weird soda flavour","Great soda flavour","Party"],
// Everyday life
["Chore you hate","Chore you don't mind","Everyday life"],["Morning person","Night owl","Everyday life"],["Easy to get up for","Impossible to get up for","Everyday life"],["Small inconvenience","Ruins your day","Everyday life"],
["Normal habit","Weird habit","Everyday life"],["Quick shower","Long shower","Everyday life"],["Bad nap","Perfect nap","Everyday life"],["Tidy room","Disaster zone","Everyday life"],
["Annoying sound","Relaxing sound","Everyday life"],["Bad parking job","Perfect parking job","Everyday life"],["Short line","Endless line","Everyday life"],["Forgettable dream","Wild dream","Everyday life"],
["Bad neighbour","Good neighbour","Everyday life"],["Bad weather","Perfect weather","Everyday life"],["Lost forever","Found right away","Everyday life"],
// Hobbies
["Cheap hobby","Expensive hobby","Hobbies"],["Indoor hobby","Outdoor hobby","Hobbies"],["Relaxing hobby","Stressful hobby","Hobbies"],["Normal collection","Weird collection","Hobbies"],
["Easy to learn","Takes years to master","Hobbies"],["Solo hobby","Group hobby","Hobbies"],["Boring hobby","Exciting hobby","Hobbies"],["Messy craft","Clean craft","Hobbies"],
["Grandparent hobby","Teenager hobby","Hobbies"],["Easy plant","Impossible to keep alive","Hobbies"],["Useless skill","Useful skill","Hobbies"],["Beginner's luck","Pure skill","Hobbies"],
["Casual gamer","Try-hard gamer","Hobbies"],["Game for two","Game for ten","Hobbies"],
// Science & nature
["Natural","Man-made","Science & nature"],["Calm sea","Stormy sea","Science & nature"],["Easy science","Rocket science","Science & nature"],["Safe experiment","Dangerous experiment","Science & nature"],
["Common rock","Rare gem","Science & nature"],["Slow process","Instant reaction","Science & nature"],["Boring planet","Fascinating planet","Science & nature"],["Near space","Deep space","Science & nature"],
["Prehistoric","Modern","Science & nature"],["Simple invention","Genius invention","Science & nature"],["Pointless invention","Life-changing invention","Science & nature"],["Mild weather","Extreme weather","Science & nature"],
["Desert","Rainforest","Science & nature"],["Mountain","Ocean","Science & nature"],["Myth","Proven fact","Science & nature"],["Short-lived","Lasts for ages","Science & nature"],
// History & world
["Ancient","Modern","History & world"],["Small country","Huge country","History & world"],["Overrated landmark","Underrated landmark","History & world"],["Boring history lesson","Wild history fact","History & world"],
["Short-lived empire","Lasted centuries","History & world"],["Old tradition","New tradition","History & world"],["Easy flag to draw","Hard flag to draw","History & world"],["Bad national dish","Great national dish","History & world"],
["Peaceful","Chaotic","History & world"],["Forgotten","Famous","History & world"],["Local legend","World famous","History & world"],["Cold country","Hot country","History & world"],
["Small festival","Huge festival","History & world"],["Old-fashioned word","Modern slang","History & world"],
// Fashion & style
["Casual","Formal","Fashion & style"],["Ugly shoes","Nice shoes","Fashion & style"],["Bad haircut","Great haircut","Fashion & style"],["Comfy","Stylish","Fashion & style"],
["Out of style","In style","Fashion & style"],["Cheap brand","Luxury brand","Fashion & style"],["Bad date outfit","Perfect date outfit","Fashion & style"],["Plain","Flashy","Fashion & style"],
["Bad hat","Great hat","Fashion & style"],["Grandpa style","Teen style","Fashion & style"],["Summer outfit","Winter outfit","Fashion & style"],["Subtle accessory","Bold accessory","Fashion & style"],
["Matching","Clashing","Fashion & style"],["Worn once","Worn every day","Fashion & style"],
// Games
["Easy video game","Hard video game","Games"],["Board game","Video game","Games"],["Forgettable game character","Iconic game character","Games"],["Calm gamer","Rage quitter","Games"],
["Short game","Endless game","Games"],["Pay to win","Skill to win","Games"],["Casual game","Competitive game","Games"],["Worst level","Best level","Games"],
["Retro game","Modern game","Games"],["Phone game","Console game","Games"],["Party game","Strategy game","Games"],["Bad boss fight","Epic boss fight","Games"],
["Easy puzzle","Impossible puzzle","Games"],["Boring card game","Fun card game","Games"],
// Random
["Normal","Weird","Random"],["Mild inconvenience","Total disaster","Random"],["Not spooky","Spooky","Random"],["Unlucky","Lucky","Random"],
["Sticky","Slippery","Random"],["Fragile","Indestructible","Random"],["Simple","Complicated","Random"],["Childish","Mature","Random"],
["Bad nickname","Great nickname","Random"],["Easy to apologise for","Hard to apologise for","Random"],["Smells like childhood","Smells like adulthood","Random"],["Cheap thrill","Once in a lifetime","Random"],
["Silly fear","Reasonable fear","Random"],["Bad boat name","Great boat name","Random"],["Cold take","Hot take","Random"]
];
