// Picks the build that takes the flasher's "Recommended" slot when the stable
// release can't be offered for a device. Order: stable (handled by the caller,
// which passes stableHidden/stableMissing as false) > an admin-picked beta >
// the release candidate > the newest beta > the nightly.
//
// - stableHidden: the admin hid stable for this device (release visibility).
// - stableMissing: stable loaded fine but ships no asset for this device.
// - builds: the flasher's test-build list ({ id, channel, available }), in
//   display order; the RC has id 'rc', the nightly has id 'nightly' and betas
//   have channel 'Beta'. Builds that aren't available are never picked.
// - pickedBetaId: the admin's recommended-beta pick for this device, if any.
//   Only applies while stable is hidden, matching the admin UI.
export function pickRecommendedBuild({ stableHidden, stableMissing, builds, pickedBetaId }) {
  if (!stableHidden && !stableMissing) return null
  const available = builds.filter((b) => b.available)
  const betas = available.filter((b) => b.channel === 'Beta')
  return (
    (stableHidden && pickedBetaId && betas.find((b) => b.id === pickedBetaId)) ||
    available.find((b) => b.id === 'rc') ||
    betas[0] ||
    available.find((b) => b.id === 'nightly') ||
    null
  )
}
