import askingForDirectionsCourse from "./courses/asking-for-directions";
import atAHotelCourse from "./courses/at-a-hotel";
import coffeeShopCourse from "./courses/coffee-shop";
import groceryStoreCourse from "./courses/grocery-store";
import officeIntroductionCourse from "./courses/office-introduction";
import restaurantCourse from "./courses/restaurant";
import weekendCampingCourse from "./courses/weekend-camping";
import { withDialogueLocalization } from "@/app/_lib/dialogue/localization";
import walkInTheParkCourse from "./courses/walk-in-the-park";
// Story courses share this registry; their course modules import data from _data/stories.
import tenMinutesADayCourse from "./courses/ten-minutes-a-day";
import gratefulCourse from "./courses/grateful";
import aSmallSurpriseCourse from "./courses/a-small-surprise";
import narutoSeason1Course from "./courses/naruto-season-1";
import aLittleLieCourse from "./courses/a-little-lie";
import conanSeason1Course from "./courses/conan-season-1";
import everydayPlansCourse from "./courses/everyday-plans";
import greetingsAndIntroductionsCourse from "./courses/greetings-and-introductions";
import greetingsAndIntroductionsA2Course from "./courses/greetings-and-introductions-a2";
import coffeeShopA2Course from "./courses/coffee-shop-a2";
import gratefulV6Course from "./courses/grateful-v6";
import gratefulA2V4Course from "./courses/grateful-a2-v4";
import tenV6Course from "./courses/ten-minutes-a-day-v6";
import tenA2V4Course from "./courses/ten-minutes-a-day-a2-v4";
import lieV6Course from "./courses/a-little-lie-v6";
import lieA2V4Course from "./courses/a-little-lie-a2-v4";
import surpriseV6Course from "./courses/a-small-surprise-v6";
import surpriseA2V4Course from "./courses/a-small-surprise-a2-v4";
import conanV4Course from "./courses/conan-season-1-a2-v4";
import narutoV6Course from "./courses/naruto-season-1-v6";
import conanV6Course from "./courses/conan-season-1-v6";
import narutoV4Course from "./courses/naruto-season-1-a2-v4";
import parkV6Course from "./courses/walk-in-the-park-v6";
import parkA2V4Course from "./courses/walk-in-the-park-a2-v4";
import directionsV6Course from "./courses/asking-for-directions-v6";
import directionsA2V4Course from "./courses/asking-for-directions-a2-v4";
import restaurantV6Course from "./courses/restaurant-v6";
import restaurantA2V4Course from "./courses/restaurant-a2-v4";
import greetingsV6Course from "./courses/greetings-and-introductions-v6";
import greetingsA2V4Course from "./courses/greetings-and-introductions-a2-v4";
import coffeeShopV6Course from "./courses/coffee-shop-v6";
import coffeeShopA2V4Course from "./courses/coffee-shop-a2-v4";
import groceryStoreV6Course from "./courses/grocery-store-v6";
import groceryStoreA2V4Course from "./courses/grocery-store-a2-v4";
import atTheAirportA2V4Course from "./courses/at-the-airport-a2-v4";
import atTheAirportV6Course from "./courses/at-the-airport-v6";
import arrivingInChicagoV6Course from "./courses/arriving-in-chicago-v6";
import arrivingInChicagoA2V4Course from "./courses/arriving-in-chicago-a2-v4";

export const lessonData = {
   // [atAHotelCourse.id]: withDialogueLocalization(atAHotelCourse),
   // [officeIntroductionCourse.id]: withDialogueLocalization(officeIntroductionCourse),
   // [weekendCampingCourse.id]: withDialogueLocalization(weekendCampingCourse),
   [directionsV6Course.id]: withDialogueLocalization(directionsV6Course),
   [coffeeShopV6Course.id]: withDialogueLocalization(coffeeShopV6Course),
   [groceryStoreV6Course.id]: withDialogueLocalization(groceryStoreV6Course),
   [restaurantV6Course.id]: withDialogueLocalization(restaurantV6Course),
   [parkV6Course.id]: withDialogueLocalization(parkV6Course),
   [tenV6Course.id]: withDialogueLocalization(tenV6Course),
   [gratefulV6Course.id]: withDialogueLocalization(gratefulV6Course),
   [surpriseV6Course.id]: withDialogueLocalization(surpriseV6Course),
   [narutoV4Course.id]: withDialogueLocalization(narutoV4Course),
   [lieV6Course.id]: withDialogueLocalization(lieV6Course),
   [conanV4Course.id]: withDialogueLocalization(conanV4Course),
   [narutoV6Course.id]: withDialogueLocalization(narutoV6Course),
   [conanV6Course.id]: withDialogueLocalization(conanV6Course),
   [everydayPlansCourse.id]: withDialogueLocalization(everydayPlansCourse),
   [greetingsV6Course.id]: withDialogueLocalization(greetingsV6Course),
   [greetingsA2V4Course.id]: withDialogueLocalization(greetingsA2V4Course),
   [coffeeShopA2V4Course.id]: withDialogueLocalization(coffeeShopA2V4Course),
   [groceryStoreA2V4Course.id]: withDialogueLocalization(groceryStoreA2V4Course),
   [restaurantA2V4Course.id]: withDialogueLocalization(restaurantA2V4Course),
   [directionsA2V4Course.id]: withDialogueLocalization(directionsA2V4Course),
   [parkA2V4Course.id]: withDialogueLocalization(parkA2V4Course),
   [gratefulA2V4Course.id]: withDialogueLocalization(gratefulA2V4Course),
   [tenA2V4Course.id]: withDialogueLocalization(tenA2V4Course),
   [lieA2V4Course.id]: withDialogueLocalization(lieA2V4Course),
   [surpriseA2V4Course.id]: withDialogueLocalization(surpriseA2V4Course),
   [atTheAirportV6Course.id]: withDialogueLocalization(atTheAirportV6Course),
   [atTheAirportA2V4Course.id]: withDialogueLocalization(atTheAirportA2V4Course),
   [arrivingInChicagoV6Course.id]: withDialogueLocalization(arrivingInChicagoV6Course),
   [arrivingInChicagoA2V4Course.id]: withDialogueLocalization(arrivingInChicagoA2V4Course),
   // Replaced by the v6/v4 courses above. Kept so old links and saved progress still open.
   [coffeeShopCourse.id]: withDialogueLocalization(coffeeShopCourse),
   [coffeeShopA2Course.id]: withDialogueLocalization(coffeeShopA2Course),
   [groceryStoreCourse.id]: withDialogueLocalization(groceryStoreCourse),
   [greetingsAndIntroductionsCourse.id]: withDialogueLocalization(greetingsAndIntroductionsCourse),
   [greetingsAndIntroductionsA2Course.id]: withDialogueLocalization(greetingsAndIntroductionsA2Course),
   [restaurantCourse.id]: withDialogueLocalization(restaurantCourse),
   [askingForDirectionsCourse.id]: withDialogueLocalization(askingForDirectionsCourse),
   [walkInTheParkCourse.id]: withDialogueLocalization(walkInTheParkCourse),
   [gratefulCourse.id]: withDialogueLocalization(gratefulCourse),
   [tenMinutesADayCourse.id]: withDialogueLocalization(tenMinutesADayCourse),
   [aLittleLieCourse.id]: withDialogueLocalization(aLittleLieCourse),
   [aSmallSurpriseCourse.id]: withDialogueLocalization(aSmallSurpriseCourse),
   [narutoSeason1Course.id]: withDialogueLocalization(narutoSeason1Course),
   [conanSeason1Course.id]: withDialogueLocalization(conanSeason1Course),
};

// Courses that stay reachable by link but are no longer listed in the catalogue or on the home page.
export const legacyCourseIds = [groceryStoreCourse.id, coffeeShopCourse.id, coffeeShopA2Course.id, greetingsAndIntroductionsCourse.id, greetingsAndIntroductionsA2Course.id, restaurantCourse.id, askingForDirectionsCourse.id, walkInTheParkCourse.id, gratefulCourse.id, tenMinutesADayCourse.id, aLittleLieCourse.id, aSmallSurpriseCourse.id, narutoSeason1Course.id, conanSeason1Course.id, everydayPlansCourse.id];
