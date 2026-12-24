import { Redirect } from "expo-router";

/** Product Guide isn't built yet, so nothing links here. The route stays only so
 *  an old bookmark lands on Child rather than on an error. */
export default function ProductGuide() {
  return <Redirect href="/child" />;
}
