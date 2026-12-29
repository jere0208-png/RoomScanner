/**
 * LA BOÎTE DE L'APPLIQUE NE CONDAMNE PLUS LA DCL — testeur « électricien » du
 * tour 1. Le bordereau écrivait « la DCL ne convient qu'au point de centre » :
 * c'est faux, une applique se raccorde aussi sur une DCL. La ligne dit ce
 * qu'est la boîte, sans énoncer de règle.
 */
import { buyingList } from '../src/geometry/conduits';

it('la boîte de l’applique dit son usage, sans exclure la DCL', () => {
  const applique = { id: 'a', kind: 'applique', wallId: 'm', along: 1, height: 1.9, side: 1 } as const;
  const boite = buyingList([], [applique]).find((r) => r.code === 'boite-derivation');
  expect(boite?.spec).toBe('Pour applique et dérivation');
  expect(boite?.quantity).toBe(1);
});
