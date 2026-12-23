import {TestBed} from '@angular/core/testing';
import {OffersStore, offerPriceLabel} from './offers';

describe('OffersStore', () => {
  let store: OffersStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    store = TestBed.inject(OffersStore);
  });

  it('trie les offres du moins cher au plus cher', () => {
    expect(store.sorted().map((o) => o.price)).toEqual([0, 5000, 12000]);
  });

  it('ne garde qu’une seule offre mise en avant', () => {
    const pro = store.add({name: 'Pro', hint: '', price: 20000, perks: ['Tout illimité'], featured: true});
    const featured = store.offers().filter((o) => o.featured);
    expect(featured.map((o) => o.id)).toEqual([pro.id]);
  });

  it('modifie puis supprime une offre', () => {
    store.update('boutique', {name: 'Boutique+', hint: '', price: 6000, perks: [], featured: false});
    expect(store.name('boutique')).toBe('Boutique+');
    expect(store.priceLabel('boutique')).toBe('6 000 F/mois');
    store.remove('boutique');
    expect(store.byId('boutique')).toBeUndefined();
  });

  it('affiche « Gratuit » pour un prix nul', () => {
    expect(offerPriceLabel(0)).toBe('Gratuit');
  });
});
