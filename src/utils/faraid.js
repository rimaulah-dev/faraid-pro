// Exact Fraction arithmetic for Faraid calculations
export class Frac {
  constructor(n, d = 1) {
    if (d === 0) throw new Error('Division by zero');
    if (d < 0) {
      n = -n;
      d = -d;
    }
    const g = Frac.gcd(Math.abs(n), Math.abs(d));
    this.n = n / g;
    this.d = d / g;
  }

  static gcd(a, b) {
    while (b !== 0) {
      const t = b;
      b = a % b;
      a = t;
    }
    return a || 1;
  }

  add(o) {
    return new Frac(this.n * o.d + o.n * this.d, this.d * o.d);
  }
  sub(o) {
    return new Frac(this.n * o.d - o.n * this.d, this.d * o.d);
  }
  mul(o) {
    return new Frac(this.n * o.n, this.d * o.d);
  }
  div(o) {
    return new Frac(this.n * o.d, this.d * o.n);
  }
  gt(o) {
    return this.n * o.d > o.n * this.d;
  }
  lt(o) {
    return this.n * o.d < o.n * this.d;
  }
  eq(o) {
    return this.n * o.d === o.n * this.d;
  }
  toNumber() {
    return this.n / this.d;
  }
  toString() {
    return this.d === 1 ? `${this.n}` : `${this.n}/${this.d}`;
  }
}

export const ZERO = new Frac(0, 1);
export const ONE = new Frac(1, 1);

export function formatMoney(amount, currency = 'MYR') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function calculateFaraid(s) {
  const shares = [];
  const blocked = [];

  const hasSons = s.sons > 0;
  const hasDaughters = s.daughters > 0;
  const hasGrandsons = !hasSons && s.grandsons > 0;
  const hasGranddaughters = !hasSons && s.granddaughters > 0;
  const hasMaleDesc = hasSons || hasGrandsons;
  const hasAnyDesc = hasMaleDesc || hasDaughters || hasGranddaughters;

  if (hasSons && s.grandsons > 0) blocked.push(`Grandsons (${s.grandsons}) blocked by Son(s)`);
  if (hasSons && s.granddaughters > 0) blocked.push(`Granddaughters (${s.granddaughters}) blocked by Son(s)`);

  // 1. Spouse
  const hasSpouse = (s.gender === 'female' && s.husband) || (s.gender === 'male' && s.wives > 0);
  if (s.gender === 'female' && s.husband) {
    const f = hasAnyDesc ? new Frac(1, 4) : new Frac(1, 2);
    shares.push({
      id: 'husband',
      name: 'Husband',
      count: 1,
      frac: f,
      basis: hasAnyDesc ? '1/4 (with descendants)' : '1/2 (no descendants)',
      isSpouse: true,
    });
  } else if (s.gender === 'male' && s.wives > 0) {
    const f = hasAnyDesc ? new Frac(1, 8) : new Frac(1, 4);
    shares.push({
      id: 'wives',
      name: s.wives > 1 ? `Wives (${s.wives})` : 'Wife',
      count: s.wives,
      frac: f,
      basis: hasAnyDesc ? '1/8 (with descendants)' : '1/4 (no descendants)',
      isSpouse: true,
    });
  }

  // 2. Mother & Grandmothers
  const totalSiblings =
    s.fullBrothers +
    s.fullSisters +
    s.paternalBrothers +
    s.paternalSisters +
    s.maternalBrothers +
    s.maternalSisters;
  const isUmariyyatan = hasSpouse && s.mother && s.father && !hasAnyDesc && totalSiblings < 2;

  if (s.mother) {
    if (isUmariyyatan) {
      const spouseFrac = s.gender === 'female' ? new Frac(1, 2) : new Frac(1, 4);
      const rem = ONE.sub(spouseFrac);
      shares.push({
        id: 'mother',
        name: 'Mother',
        count: 1,
        frac: rem.mul(new Frac(1, 3)),
        basis: '1/3 of remainder (Umariyyatan)',
        isSpouse: false,
      });
    } else if (hasAnyDesc || totalSiblings >= 2) {
      shares.push({
        id: 'mother',
        name: 'Mother',
        count: 1,
        frac: new Frac(1, 6),
        basis: hasAnyDesc ? '1/6 (with descendants)' : '1/6 (with 2+ siblings)',
        isSpouse: false,
      });
    } else {
      shares.push({
        id: 'mother',
        name: 'Mother',
        count: 1,
        frac: new Frac(1, 3),
        basis: '1/3 (no descendants, <2 siblings)',
        isSpouse: false,
      });
    }
  }

  const matGMEligible = s.maternalGrandmother && !s.mother;
  const patGMEligible = s.paternalGrandmother && !s.mother && !s.father;
  if (s.maternalGrandmother && s.mother) blocked.push('Maternal Grandmother blocked by Mother');
  if (s.paternalGrandmother && (s.mother || s.father)) {
    blocked.push(`Paternal Grandmother blocked by ${s.mother ? 'Mother' : 'Father'}`);
  }

  if (matGMEligible && patGMEligible) {
    shares.push({ id: 'matGM', name: 'Maternal Grandmother', count: 1, frac: new Frac(1, 12), basis: '1/6 shared equally', isSpouse: false });
    shares.push({ id: 'patGM', name: 'Paternal Grandmother', count: 1, frac: new Frac(1, 12), basis: '1/6 shared equally', isSpouse: false });
  } else if (matGMEligible) {
    shares.push({ id: 'matGM', name: 'Maternal Grandmother', count: 1, frac: new Frac(1, 6), basis: '1/6', isSpouse: false });
  } else if (patGMEligible) {
    shares.push({ id: 'patGM', name: 'Paternal Grandmother', count: 1, frac: new Frac(1, 6), basis: '1/6', isSpouse: false });
  }

  // 3. Father & Grandfather
  const hasEffectiveFather = s.father;
  const hasEffectiveGF = !s.father && s.grandfather;
  if (s.father && s.grandfather) blocked.push('Paternal Grandfather blocked by Father');

  if (hasEffectiveFather && hasAnyDesc) {
    shares.push({
      id: 'father',
      name: 'Father',
      count: 1,
      frac: new Frac(1, 6),
      basis: hasMaleDesc ? '1/6 (with male descendant)' : '1/6 + residue',
      isSpouse: false,
    });
  } else if (hasEffectiveGF && hasAnyDesc) {
    shares.push({
      id: 'grandfather',
      name: 'Paternal Grandfather',
      count: 1,
      frac: new Frac(1, 6),
      basis: hasMaleDesc ? '1/6 (with male descendant)' : '1/6 + residue',
      isSpouse: false,
    });
  }

  // 4. Daughters & Granddaughters
  if (!hasSons && hasDaughters) {
    const f = s.daughters === 1 ? new Frac(1, 2) : new Frac(2, 3);
    shares.push({
      id: 'daughters',
      name: s.daughters > 1 ? `Daughters (${s.daughters})` : 'Daughter',
      count: s.daughters,
      frac: f,
      basis: s.daughters === 1 ? '1/2 (sole daughter)' : '2/3 (2+ daughters)',
      isSpouse: false,
    });
  }

  if (!hasSons && !hasGrandsons && hasGranddaughters) {
    if (s.daughters === 0) {
      const f = s.granddaughters === 1 ? new Frac(1, 2) : new Frac(2, 3);
      shares.push({
        id: 'granddaughters',
        name: s.granddaughters > 1 ? `Granddaughters (${s.granddaughters})` : 'Granddaughter',
        count: s.granddaughters,
        frac: f,
        basis: s.granddaughters === 1 ? '1/2' : '2/3',
        isSpouse: false,
      });
    } else if (s.daughters === 1) {
      shares.push({
        id: 'granddaughters',
        name: s.granddaughters > 1 ? `Granddaughters (${s.granddaughters})` : 'Granddaughter',
        count: s.granddaughters,
        frac: new Frac(1, 6),
        basis: '1/6 (completing 2/3)',
        isSpouse: false,
      });
    } else {
      blocked.push(`Granddaughters (${s.granddaughters}) blocked by 2+ Daughters`);
    }
  }

  // 5. Uterine Siblings
  const totalUterine = s.maternalBrothers + s.maternalSisters;
  if (totalUterine > 0) {
    if (hasAnyDesc || s.father || s.grandfather) {
      blocked.push(`Maternal Siblings (${totalUterine}) blocked by ${hasAnyDesc ? 'descendants' : 'Father/Grandfather'}`);
    } else {
      const totalUterineFrac = totalUterine === 1 ? new Frac(1, 6) : new Frac(1, 3);
      if (s.maternalBrothers > 0) {
        const f = totalUterineFrac.mul(new Frac(s.maternalBrothers, totalUterine));
        shares.push({
          id: 'matBro',
          name: s.maternalBrothers > 1 ? `Maternal Brothers (${s.maternalBrothers})` : 'Maternal Brother',
          count: s.maternalBrothers,
          frac: f,
          basis: totalUterine === 1 ? '1/6' : '1/3 shared equally',
          isSpouse: false,
        });
      }
      if (s.maternalSisters > 0) {
        const f = totalUterineFrac.mul(new Frac(s.maternalSisters, totalUterine));
        shares.push({
          id: 'matSis',
          name: s.maternalSisters > 1 ? `Maternal Sisters (${s.maternalSisters})` : 'Maternal Sister',
          count: s.maternalSisters,
          frac: f,
          basis: totalUterine === 1 ? '1/6' : '1/3 shared equally',
          isSpouse: false,
        });
      }
    }
  }

  // 6. Full & Paternal Siblings
  const sibsBlockedByAscOrDesc = s.father || hasMaleDesc;
  if (sibsBlockedByAscOrDesc) {
    const blocker = s.father ? 'Father' : 'male descendant';
    if (s.fullBrothers + s.fullSisters > 0) blocked.push(`Full Siblings (${s.fullBrothers + s.fullSisters}) blocked by ${blocker}`);
    if (s.paternalBrothers + s.paternalSisters > 0) blocked.push(`Paternal Siblings (${s.paternalBrothers + s.paternalSisters}) blocked by ${blocker}`);
  } else {
    if (s.fullBrothers === 0 && s.fullSisters > 0 && !hasAnyDesc) {
      const f = s.fullSisters === 1 ? new Frac(1, 2) : new Frac(2, 3);
      shares.push({
        id: 'fullSis',
        name: s.fullSisters > 1 ? `Full Sisters (${s.fullSisters})` : 'Full Sister',
        count: s.fullSisters,
        frac: f,
        basis: s.fullSisters === 1 ? '1/2' : '2/3',
        isSpouse: false,
      });
    }

    const fullSisAsabahMaalGhayr = s.fullBrothers === 0 && s.fullSisters > 0 && hasAnyDesc;
    if (s.fullBrothers > 0 || fullSisAsabahMaalGhayr) {
      if (s.paternalBrothers + s.paternalSisters > 0) {
        blocked.push(
          `Paternal Siblings (${s.paternalBrothers + s.paternalSisters}) blocked by ${
            s.fullBrothers > 0 ? 'Full Brother(s)' : 'Full Sister(s) as Asabah'
          }`
        );
      }
    } else if (s.paternalBrothers === 0 && s.paternalSisters > 0 && !hasAnyDesc) {
      if (s.fullSisters === 0) {
        const f = s.paternalSisters === 1 ? new Frac(1, 2) : new Frac(2, 3);
        shares.push({
          id: 'patSis',
          name: s.paternalSisters > 1 ? `Paternal Sisters (${s.paternalSisters})` : 'Paternal Sister',
          count: s.paternalSisters,
          frac: f,
          basis: s.paternalSisters === 1 ? '1/2' : '2/3',
          isSpouse: false,
        });
      } else if (s.fullSisters === 1) {
        shares.push({
          id: 'patSis',
          name: s.paternalSisters > 1 ? `Paternal Sisters (${s.paternalSisters})` : 'Paternal Sister',
          count: s.paternalSisters,
          frac: new Frac(1, 6),
          basis: '1/6 (completing 2/3)',
          isSpouse: false,
        });
      } else {
        blocked.push(`Paternal Sisters (${s.paternalSisters}) blocked by 2+ Full Sisters`);
      }
    }
  }

  // Sum fixed shares
  const fixedSum = shares.reduce((acc, item) => acc.add(item.frac), ZERO);
  const remainder = ONE.sub(fixedSum);
  let hasAsabah = false;
  let caseType = 'Standard';
  let caseNote = 'Fixed shares and residue (Asabah) distributed according to standard Faraid rules.';

  // 7. Asabah
  if (remainder.gt(ZERO)) {
    if (hasSons) {
      hasAsabah = true;
      const totalUnits = s.sons * 2 + s.daughters;
      shares.push({
        id: 'sons',
        name: s.sons > 1 ? `Sons (${s.sons})` : 'Son',
        count: s.sons,
        frac: remainder.mul(new Frac(s.sons * 2, totalUnits)),
        basis: 'Asabah (2:1)',
        isSpouse: false,
      });
      if (s.daughters > 0) {
        shares.push({
          id: 'daughters',
          name: s.daughters > 1 ? `Daughters (${s.daughters})` : 'Daughter',
          count: s.daughters,
          frac: remainder.mul(new Frac(s.daughters, totalUnits)),
          basis: 'Asabah (2:1)',
          isSpouse: false,
        });
      }
    } else if (hasGrandsons) {
      hasAsabah = true;
      const totalUnits = s.grandsons * 2 + s.granddaughters;
      shares.push({
        id: 'grandsons',
        name: s.grandsons > 1 ? `Grandsons (${s.grandsons})` : 'Grandson',
        count: s.grandsons,
        frac: remainder.mul(new Frac(s.grandsons * 2, totalUnits)),
        basis: 'Asabah (2:1)',
        isSpouse: false,
      });
      if (s.granddaughters > 0) {
        shares.push({
          id: 'granddaughters',
          name: s.granddaughters > 1 ? `Granddaughters (${s.granddaughters})` : 'Granddaughter',
          count: s.granddaughters,
          frac: remainder.mul(new Frac(s.granddaughters, totalUnits)),
          basis: 'Asabah (2:1)',
          isSpouse: false,
        });
      }
    } else if (hasEffectiveFather) {
      hasAsabah = true;
      const existing = shares.find((x) => x.id === 'father');
      if (existing) existing.frac = existing.frac.add(remainder);
      else shares.push({ id: 'father', name: 'Father', count: 1, frac: remainder, basis: 'Asabah (sole residue)', isSpouse: false });
    } else if (hasEffectiveGF) {
      hasAsabah = true;
      const existing = shares.find((x) => x.id === 'grandfather');
      if (existing) existing.frac = existing.frac.add(remainder);
      else shares.push({ id: 'grandfather', name: 'Paternal Grandfather', count: 1, frac: remainder, basis: 'Asabah (sole residue)', isSpouse: false });
    } else if (!sibsBlockedByAscOrDesc && s.fullBrothers > 0) {
      hasAsabah = true;
      const totalUnits = s.fullBrothers * 2 + s.fullSisters;
      shares.push({
        id: 'fullBro',
        name: s.fullBrothers > 1 ? `Full Brothers (${s.fullBrothers})` : 'Full Brother',
        count: s.fullBrothers,
        frac: remainder.mul(new Frac(s.fullBrothers * 2, totalUnits)),
        basis: 'Asabah (2:1)',
        isSpouse: false,
      });
      if (s.fullSisters > 0) {
        shares.push({
          id: 'fullSis',
          name: s.fullSisters > 1 ? `Full Sisters (${s.fullSisters})` : 'Full Sister',
          count: s.fullSisters,
          frac: remainder.mul(new Frac(s.fullSisters, totalUnits)),
          basis: 'Asabah (2:1)',
          isSpouse: false,
        });
      }
    } else if (!sibsBlockedByAscOrDesc && s.fullSisters > 0 && hasAnyDesc) {
      hasAsabah = true;
      shares.push({
        id: 'fullSis',
        name: s.fullSisters > 1 ? `Full Sisters (${s.fullSisters})` : 'Full Sister',
        count: s.fullSisters,
        frac: remainder,
        basis: "Asabah ma'al-Ghayr",
        isSpouse: false,
      });
    } else if (!sibsBlockedByAscOrDesc && s.paternalBrothers > 0 && !(s.fullBrothers > 0 || (s.fullSisters > 0 && hasAnyDesc))) {
      hasAsabah = true;
      const totalUnits = s.paternalBrothers * 2 + s.paternalSisters;
      shares.push({
        id: 'patBro',
        name: s.paternalBrothers > 1 ? `Paternal Brothers (${s.paternalBrothers})` : 'Paternal Brother',
        count: s.paternalBrothers,
        frac: remainder.mul(new Frac(s.paternalBrothers * 2, totalUnits)),
        basis: 'Asabah (2:1)',
        isSpouse: false,
      });
      if (s.paternalSisters > 0) {
        shares.push({
          id: 'patSis',
          name: s.paternalSisters > 1 ? `Paternal Sisters (${s.paternalSisters})` : 'Paternal Sister',
          count: s.paternalSisters,
          frac: remainder.mul(new Frac(s.paternalSisters, totalUnits)),
          basis: 'Asabah (2:1)',
          isSpouse: false,
        });
      }
    } else if (!sibsBlockedByAscOrDesc && s.paternalSisters > 0 && hasAnyDesc && s.fullSisters === 0) {
      hasAsabah = true;
      shares.push({
        id: 'patSis',
        name: s.paternalSisters > 1 ? `Paternal Sisters (${s.paternalSisters})` : 'Paternal Sister',
        count: s.paternalSisters,
        frac: remainder,
        basis: "Asabah ma'al-Ghayr",
        isSpouse: false,
      });
    }
  }

  // 8. Awl or Radd
  if (fixedSum.gt(ONE)) {
    caseType = 'Awl (Proportional Reduction)';
    caseNote = `Sum of fixed shares (${fixedSum.toString()}) exceeded 1. All shares were proportionally reduced.`;
    shares.forEach((item) => {
      item.frac = item.frac.div(fixedSum);
    });
  } else if (!hasAsabah && fixedSum.lt(ONE) && shares.length > 0) {
    const nonSpouse = shares.filter((x) => !x.isSpouse);
    if (nonSpouse.length > 0) {
      caseType = 'Radd (Surplus Return)';
      caseNote = `Surplus (${remainder.toString()}) returned proportionally to blood-relative fixed-share heirs (excluding spouse).`;
      const spouseSum = shares.filter((x) => x.isSpouse).reduce((a, b) => a.add(b.frac), ZERO);
      const nonSpouseSum = nonSpouse.reduce((a, b) => a.add(b.frac), ZERO);
      const targetNonSpouse = ONE.sub(spouseSum);
      nonSpouse.forEach((item) => {
        item.frac = item.frac.div(nonSpouseSum).mul(targetNonSpouse);
      });
    } else {
      caseType = 'Surplus (Bayt al-Mal)';
      caseNote = `Only spouse is present; remaining ${remainder.toString()} goes to Bayt al-Mal (or Radd to spouse in some jurisdictions).`;
    }
  }

  return { shares, blocked, caseType, caseNote };
}
