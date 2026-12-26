import { getTranslations } from "next-intl/server";
import GardenView from "../_components/GardenView";

export async function generateMetadata({ params }) {
	const { locale } = await params;
	const t = await getTranslations({ locale, namespace: "Rank" });
	return { title: t("gardenTitle") };
}

export default function GardenPage() {
	return <GardenView />;
}
