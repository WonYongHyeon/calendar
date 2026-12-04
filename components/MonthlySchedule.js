"use client";

import Calendar from "./Calendar";
import styles from "../src/app/main.module.css";

export default function MonthlySchedule({ admin }) {
  const isAdmin = ["admin", "super_admin"].includes(admin?.role);

  return (
    <section className={styles.scheduleSection} aria-label="월간 일정표">
      <Calendar isAdmin={isAdmin} fitViewport />
    </section>
  );
}
