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
import coffeeShopV6Course from "./courses/coffee-shop-v6";
import coffeeShopA2V4Course from "./courses/coffee-shop-a2-v4";
import groceryStoreV6Course from "./courses/grocery-store-v6";
import groceryStoreA2V4Course from "./courses/grocery-store-a2-v4";

export const lessonData = {
   // [atAHotelCourse.id]: withDialogueLocalization(atAHotelCourse),
   // [officeIntroductionCourse.id]: withDialogueLocalization(officeIntroductionCourse),
   // [weekendCampingCourse.id]: withDialogueLocalization(weekendCampingCourse),
   [askingForDirectionsCourse.id]: withDialogueLocalization(askingForDirectionsCourse),
   [coffeeShopCourse.id]: withDialogueLocalization(coffeeShopCourse),
   [groceryStoreV6Course.id]: withDialogueLocalization(groceryStoreV6Course),
   [restaurantCourse.id]: withDialogueLocalization(restaurantCourse),
   [walkInTheParkCourse.id]: withDialogueLocalization(walkInTheParkCourse),
   [tenMinutesADayCourse.id]: withDialogueLocalization(tenMinutesADayCourse),
   [gratefulCourse.id]: withDialogueLocalization(gratefulCourse),
   [aSmallSurpriseCourse.id]: withDialogueLocalization(aSmallSurpriseCourse),
   [narutoSeason1Course.id]: withDialogueLocalization(narutoSeason1Course),
   [aLittleLieCourse.id]: withDialogueLocalization(aLittleLieCourse),
   [conanSeason1Course.id]: withDialogueLocalization(conanSeason1Course),
   [everydayPlansCourse.id]: withDialogueLocalization(everydayPlansCourse),
   [greetingsAndIntroductionsCourse.id]: withDialogueLocalization(greetingsAndIntroductionsCourse),
   [greetingsAndIntroductionsA2Course.id]: withDialogueLocalization(greetingsAndIntroductionsA2Course),
    [coffeeShopA2Course.id]: withDialogueLocalization(coffeeShopA2Course),
   [groceryStoreA2V4Course.id]: withDialogueLocalization(groceryStoreA2V4Course),
   // Replaced by the v6/v4 grocery courses above. Kept so old links and saved progress still open.
   [groceryStoreCourse.id]: withDialogueLocalization(groceryStoreCourse),
   // Test lessons for the A1 v6 / A2 v4 rules; hidden from production builds.
   ...(process.env.NODE_ENV !== "production" ? {
      [coffeeShopV6Course.id]: withDialogueLocalization(coffeeShopV6Course),
      [coffeeShopA2V4Course.id]: withDialogueLocalization(coffeeShopA2V4Course),
   } : {}),
};

// Courses that stay reachable by link but are no longer listed in the catalogue or on the home page.
export const legacyCourseIds = [groceryStoreCourse.id];
