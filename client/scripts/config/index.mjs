import askingForDirections from "./dialogues/asking-for-directions.mjs";
import atAHotel from "./dialogues/at-a-hotel.mjs";
import greetingsAndIntroductionsV6 from "./dialogues/greetings-and-introductions-v6.mjs";
import greetingsAndIntroductionsA2V4 from "./dialogues/greetings-and-introductions-a2-v4.mjs";
import restaurantV6 from "./dialogues/restaurant-v6.mjs";
import restaurantA2V4 from "./dialogues/restaurant-a2-v4.mjs";
import directionsV6 from "./dialogues/asking-for-directions-v6.mjs";
import directionsA2V4 from "./dialogues/asking-for-directions-a2-v4.mjs";
import parkV6 from "./dialogues/walk-in-the-park-v6.mjs";
import parkA2V4 from "./dialogues/walk-in-the-park-a2-v4.mjs";
import coffeeShop from "./dialogues/coffee-shop.mjs";
import coffeeShopA2 from "./dialogues/coffee-shop-a2.mjs";
import coffeeShopV6 from "./dialogues/coffee-shop-v6.mjs";
import coffeeShopA2V4 from "./dialogues/coffee-shop-a2-v4.mjs";
import airportV6 from "./dialogues/at-the-airport-v6.mjs";
import airportA2V4 from "./dialogues/at-the-airport-a2-v4.mjs";
import arrivingV6 from "./dialogues/arriving-in-chicago-v6.mjs";
import arrivingA2V4 from "./dialogues/arriving-in-chicago-a2-v4.mjs";
import groceryStoreV6 from "./dialogues/grocery-store-v6.mjs";
import groceryStoreA2V4 from "./dialogues/grocery-store-a2-v4.mjs";
import greetingsAndIntroductions from "./dialogues/greetings-and-introductions.mjs";
import greetingsAndIntroductionsA2 from "./dialogues/greetings-and-introductions-a2.mjs";
import everydayPlans from "./dialogues/everyday-plans.mjs";
import groceryStore from "./dialogues/grocery-store.mjs";
import restaurant from "./dialogues/restaurant.mjs";
import walkInThePark from "./dialogues/walk-in-the-park.mjs";
import weekendCamping from "./dialogues/weekend-camping.mjs";
import tenMinutesADay from "./stories/ten-minutes-a-day.mjs";
import tenA2V4 from "./stories/ten-minutes-a-day-a2-v4.mjs";
import tenV6 from "./stories/ten-minutes-a-day-v6.mjs";
import grateful from "./stories/grateful.mjs";
import gratefulA2V4 from "./stories/grateful-a2-v4.mjs";
import gratefulV6 from "./stories/grateful-v6.mjs";
import aSmallSurprise from "./stories/a-small-surprise.mjs";
import surpriseA2V4 from "./stories/a-small-surprise-a2-v4.mjs";
import surpriseV6 from "./stories/a-small-surprise-v6.mjs";
import theBoyWhoWasAfraidToFall from "./stories/the-boy-who-was-afraid-to-fall.mjs";
import aLittleLie from "./stories/a-little-lie.mjs";
import lieA2V4 from "./stories/a-little-lie-a2-v4.mjs";
import lieV6 from "./stories/a-little-lie-v6.mjs";
import conanV4 from "./anime/conan-season-1-a2-v4.mjs";
import narutoV4 from "./anime/naruto-season-1-a2-v4.mjs";
import narutoV6 from "./anime/naruto-season-1-v6.mjs";
import conanV6 from "./anime/conan-season-1-v6.mjs";
import narutoSeason1 from "./anime/naruto-season-1.mjs";
import conanSeason1 from "./anime/conan-season-1.mjs";

export const dialogueCourseConfigs = [
	weekendCamping,
	askingForDirections,
	coffeeShop,
	coffeeShopA2,
	coffeeShopV6,
	parkV6,
	parkA2V4,
	directionsV6,
	directionsA2V4,
	restaurantV6,
	restaurantA2V4,
	greetingsAndIntroductionsV6,
	greetingsAndIntroductionsA2V4,
	coffeeShopA2V4,
	airportV6,
	airportA2V4,
	arrivingV6,
	arrivingA2V4,
	groceryStoreV6,
	groceryStoreA2V4,
	everydayPlans,
	atAHotel,
	groceryStore,
	restaurant,
	walkInThePark,
	greetingsAndIntroductions,
	greetingsAndIntroductionsA2,
];

export const storyCourseConfigs = [
	narutoV6,
	conanV6,
	narutoV4,
	conanV4,
	surpriseA2V4,
	surpriseV6,
	lieA2V4,
	lieV6,
	tenA2V4,
	tenV6,
	gratefulA2V4,
	gratefulV6,
	tenMinutesADay,
	grateful,
	aSmallSurprise,
	theBoyWhoWasAfraidToFall,
	aLittleLie,
	narutoSeason1,
	conanSeason1,
];

export const courseConfigs = [...dialogueCourseConfigs, ...storyCourseConfigs];
