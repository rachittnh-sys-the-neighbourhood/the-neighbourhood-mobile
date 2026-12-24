import { Redirect } from "expo-router";

/** Development Kit isn't built yet, so nothing links here. The route stays only so
 *  an old bookmark lands on Child rather than on an error. */
export default function DevelopmentKit() {
  return <Redirect href="/child" />;
}
