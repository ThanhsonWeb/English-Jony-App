import Image from "next/image";
import { LogIn } from "lucide-react";
import { Link } from "@/i18n/navigation";
import styles from "../rank.module.css";

export default function RankGuestView({ t }) {
	return (
		<section className={styles.guestHero} aria-labelledby="rank-guest-title">
			<div className={styles.guestArtwork}>
				<Image src="/stories/hero-bg-rank.png" alt="" width={1774} height={887}
					sizes="(max-width: 639px) calc(100vw - 32px), (max-width: 900px) 420px, 46vw" priority />
			</div>
			<div className={styles.guestContent}>
				<h2 id="rank-guest-title">{t("guest.title")}</h2>
				<p>{t("guest.body")}</p>
				<div className={styles.guestActions}>
					<Link href="/login" className={styles.guestLogin}><LogIn size={18} aria-hidden="true" />{t("guest.login")}</Link>
					<Link href="/signup" className={styles.guestSignup}>{t("guest.signup")}</Link>
				</div>
			</div>
		</section>
	);
}
